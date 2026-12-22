# Per-asset PBR bake (Adam's texture spec, 2026-12-16).
# Stage 1 (surfaces.py) gives every material its real surface: tiled detail + normal maps, real
# roughness/metal. This stage gives each asset its own clean UV map and bakes, in Cycles:
#   base color (surface detail x color x wear), normal (tangent space), and an ORM map
#   (R = ambient occlusion, G = roughness, B = metalness, the glTF packing).
# The wear layer follows the asset's condition and exposure (Texture DNA): dust on faces that
# point up, dirt in creases, worn edges, and rust and rain streaks only on outdoor assets.
# After the bake the asset has one material that uses the three maps (one draw call).
import os, math, json, zlib
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "out")

# condition: (dust, dirt, edge wear)
CONDITIONS = {
    "new": (0.0, 0.0, 0.0), "lightly_used": (0.15, 0.15, 0.15), "maintained": (0.08, 0.1, 0.25),
    "weathered": (0.3, 0.3, 0.35), "heavily_worn": (0.35, 0.45, 0.6), "damaged": (0.45, 0.5, 0.7),
    "abandoned": (0.5, 0.35, 0.3),
}
OUTDOOR = {"rain_barrel", "proj_rain_barrels", "traffic_cone", "pallet", "tarp", "garden_hose",
           "broken_bike", "trash_bag", "trash_pile", "firewood", "scrap_wood", "proj_rocket_stove",
           "propane_1lb", "gas_can", "metal_bin", "plastic_sheet", "wet_floor_sign"}
CONDITION = {
    # items: three months on a shelf or in a drawer
    "broken_bike": "damaged", "broken_radio": "damaged", "old_toaster": "heavily_worn",
    "pry_bar": "heavily_worn", "toolkit": "heavily_worn", "hardware_parts": "weathered",
    "firewood": "weathered", "scrap_wood": "weathered", "metal_bin": "weathered", "gas_can": "weathered",
    "garden_hose": "weathered", "tarp": "weathered", "rain_barrel": "weathered", "generator": "heavily_worn",
    "stove_kit": "lightly_used", "pipe_fittings": "weathered", "knife": "maintained", "multitool": "maintained",
    "rifle": "maintained", "bow": "maintained", "boots": "lightly_used", "backpack": "lightly_used",
    # props: the town has been left for three months
    "ceiling_tile": "abandoned", "trash_pile": "abandoned", "trash_bag": "weathered", "glass_shards": "abandoned",
    "paper_scatter": "abandoned", "mail_pile": "abandoned", "chair": "damaged", "covered_body": "abandoned",
    "traffic_cone": "weathered", "pallet": "weathered", "wet_floor_sign": "abandoned",
    "proj_filter_station": "maintained", "proj_home_battery": "maintained", "proj_second_battery": "maintained",
    "proj_insulate_living": "maintained", "proj_led_lights": "maintained", "proj_med_cabinet": "maintained",
    "proj_rain_barrels": "weathered", "proj_rocket_stove": "weathered", "proj_sealed_store": "maintained",
    "proj_sick_room": "maintained", "proj_wood_stove": "maintained",
}
GROUP_CONDITION = {"items": "lightly_used", "props": "abandoned", "fixtures": "abandoned"}
DIRECTIONAL = {"wood", "metal", "rope", "cardboard", "knit", "nylon"}  # pattern follows the part


def seed_of(aid):
    return zlib.crc32(aid.encode()) % 10000


def dna_for(aid, group, used):
    cond = CONDITION.get(aid, GROUP_CONDITION.get(group, "lightly_used"))
    dust, dirt, wear = CONDITIONS[cond]
    out = aid in OUTDOOR
    s = seed_of(aid)
    r = np.random.default_rng(s)
    return dict(
        seed=s, condition=cond, exposure="outdoor" if out else "indoor",
        dust=dust * (0.6 if out else 1.0), dirt=dirt, edge_wear=wear,
        rust=(0.5 if cond in ("weathered", "heavily_worn", "damaged", "abandoned") else 0.25) if out else 0.0,
        rain_streaks=0.5 if out else 0.0, sun_fade=0.3 if out else 0.0,
        color_variation=round(float(r.uniform(-0.03, 0.03)), 3),
        roughness_variation=0.08,
        uv_offset=[round(float(r.uniform(0, 1)), 3), round(float(r.uniform(0, 1)), 3)],
        uv_rotation=int(r.choice([0, 90, 180, 270])),
        materials={},
    )


def resolution(o, group):
    area = sum(p.area for p in o.data.polygons)
    mm = 1.0 if group == "items" else 3.0  # texel size: items are seen from 0.5 m, props and fixtures from 1-11 m
    px = math.sqrt(area) / (mm / 1000) / 0.8
    res = 2 ** round(math.log2(max(px, 1)))
    return int(min(max(res, 256), 1024 if group == "items" else 2048))


def lightmap_uv(o):
    me = o.data
    uv = me.uv_layers.new(name="Bake")
    me.uv_layers.active = uv
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.0,
                             correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(margin=0.004, rotate=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    return uv


# ---------- node helpers ----------
def _n(nt, t, **kw):
    n = nt.nodes.new(t)
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def _math(nt, op, a, b=None, clamp=True):
    n = _n(nt, "ShaderNodeMath", operation=op, use_clamp=clamp)
    for i, x in enumerate((a, b)):
        if x is None:
            continue
        if isinstance(x, (int, float)):
            n.inputs[i].default_value = x
        else:
            nt.links.new(x, n.inputs[i])
    return n.outputs[0]


def _mix(nt, a, b, f, blend="MIX"):
    n = _n(nt, "ShaderNodeMix", data_type="RGBA", blend_type=blend)
    for idx, x in ((6, a), (7, b), (0, f)):
        if isinstance(x, (tuple, list)):
            n.inputs[idx].default_value = (*x[:3], 1) if idx != 0 else x
        elif isinstance(x, (int, float)):
            n.inputs[idx].default_value = x
        else:
            nt.links.new(x, n.inputs[idx])
    return n.outputs[2]


def _lin(hx):
    h = hx.lstrip("#")
    return [(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in (int(h[k:k + 2], 16) / 255 for k in (0, 2, 4))]


def _noise(nt, scale, seed, detail=4.0, stretch=(1, 1, 1)):
    tc = _n(nt, "ShaderNodeTexCoord")
    mp = _n(nt, "ShaderNodeMapping")
    mp.inputs["Scale"].default_value = stretch
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nz = _n(nt, "ShaderNodeTexNoise", noise_dimensions="4D")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["W"].default_value = seed
    nz.inputs["Detail"].default_value = detail
    nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
    # 0..1 breakup mask with soft contrast
    return _math(nt, "MULTIPLY_ADD", nz.outputs["Fac"], 2.2) if False else _range(nt, nz.outputs["Fac"], 0.35, 0.7)


def _range(nt, x, a, b):
    n = _n(nt, "ShaderNodeMapRange", clamp=True)
    n.inputs["From Min"].default_value = a
    n.inputs["From Max"].default_value = b
    nt.links.new(x, n.inputs["Value"])
    return n.outputs["Result"]


def wear_tree(m, surf, dna, size):
    """Add wear and channel outputs to a dressed material. Returns sockets: color, rough, metal."""
    nt = m.nodes if False else m.node_tree
    b = nt.nodes.get("Principled BSDF")
    bc = b.inputs["Base Color"]
    tiled = bc.links[0].from_socket if bc.links else None
    base = tuple(bc.default_value)
    det = None
    for n in nt.nodes:
        if n.type == "TEX_IMAGE" and n.image and ("_c.png" in n.image.name or "_c.exr" in n.image.name):
            det = n.outputs["Color"]
    photo_r = next((n.outputs["Color"] for n in nt.nodes if n.type == "TEX_IMAGE" and n.label == "photo_r"), None)
    det_mean = 1.0 if m.get("photo") else 0.93
    rough0 = b.inputs["Roughness"].default_value
    metal0 = b.inputs["Metallic"].default_value
    seed = dna["seed"] % 997 / 10.0

    # color variation per asset (small value shift)
    col = tiled if tiled is not None else base
    col = _mix(nt, col, (1 + dna["color_variation"],) * 3, 1.0, "MULTIPLY")

    geo = _n(nt, "ShaderNodeNewGeometry")
    sep = _n(nt, "ShaderNodeSeparateXYZ"); nt.links.new(geo.outputs["Normal"], sep.inputs[0])
    top = _range(nt, sep.outputs["Z"], 0.45, 0.95)                      # faces that point up
    bottom = _range(nt, _math(nt, "MULTIPLY", sep.outputs["Z"], -1.0, clamp=False), 0.2, 0.9)
    vert = _math(nt, "SUBTRACT", 1.0, _math(nt, "ABSOLUTE", sep.outputs["Z"]))
    ao = _n(nt, "ShaderNodeAmbientOcclusion", only_local=True, samples=16)
    ao.inputs["Distance"].default_value = size * 0.08
    crev = _range(nt, ao.outputs["AO"], 0.85, 0.4)                       # creases and contact areas
    bev = _n(nt, "ShaderNodeBevel", samples=8); bev.inputs["Radius"].default_value = size * 0.012
    dot = _n(nt, "ShaderNodeVectorMath", operation="DOT_PRODUCT")
    nt.links.new(bev.outputs["Normal"], dot.inputs[0]); nt.links.new(geo.outputs["Normal"], dot.inputs[1])
    edge = _range(nt, dot.outputs["Value"], 0.985, 0.9)                  # convex edges

    n1 = _noise(nt, 3.0 / size, seed)
    n2 = _noise(nt, 1.5 / size, seed + 3.1)
    n3 = _noise(nt, 12.0 / size, seed + 7.7, detail=6)
    D = _math(nt, "MULTIPLY", _math(nt, "MULTIPLY", top, n2), dna["dust"] * 1.4)
    G = _math(nt, "MULTIPLY", _math(nt, "MULTIPLY", crev, n1), dna["dirt"] * 1.6)
    E = _math(nt, "MULTIPLY", _math(nt, "MULTIPLY", edge, n3), dna["edge_wear"] * 1.5)

    grime, dust = _lin("#3b342c"), _lin("#a39886")
    col = _mix(nt, col, grime, G)
    if surf == "paint_metal":
        col = _mix(nt, col, _lin("#9aa0a6"), E)                  # paint chips show bare steel
    elif surf in ("plastic", "rubber", "wood", "fabric", "nylon", "leather", "paper", "cardboard", "knit"):
        col = _mix(nt, col, (1.18, 1.18, 1.18), _math(nt, "MULTIPLY", E, 0.6), "MULTIPLY")  # rubbed, lighter
    R = None
    if dna["rust"] and surf in ("metal", "paint_metal"):
        nr = _noise(nt, 6.0 / size, seed + 11.3, detail=8)
        R = _math(nt, "MULTIPLY", _math(nt, "MULTIPLY", _math(nt, "ADD", _math(nt, "MULTIPLY", edge, 0.7), bottom), nr), dna["rust"] * 1.5)
        col = _mix(nt, col, _lin("#7a4428"), R)
    if dna["rain_streaks"]:
        ns = _noise(nt, 4.0 / size, seed + 5.5, detail=3, stretch=(6, 6, 0.4))
        S = _math(nt, "MULTIPLY", _math(nt, "MULTIPLY", vert, ns), dna["rain_streaks"] * 0.5)
        col = _mix(nt, col, (0.8, 0.8, 0.78), S, "MULTIPLY")
    if dna["sun_fade"]:
        col = _mix(nt, col, (0.75, 0.73, 0.7), _math(nt, "MULTIPLY", top, dna["sun_fade"] * 0.5), "SCREEN")
    col = _mix(nt, col, dust, D)

    # roughness: surface value + variation from the detail map, dust and dirt make it matte
    rough = rough0
    if photo_r is not None:
        # measured roughness of the photo set, centred on 0.5, added to the surface value
        bw = _n(nt, "ShaderNodeRGBToBW"); nt.links.new(photo_r, bw.inputs[0])
        rough = _math(nt, "ADD", rough0, _math(nt, "SUBTRACT", bw.outputs[0], 0.5, clamp=False))
    elif det is not None:
        bw = _n(nt, "ShaderNodeRGBToBW"); nt.links.new(det, bw.inputs[0])
        rough = _math(nt, "ADD", rough0, _math(nt, "MULTIPLY", _math(nt, "SUBTRACT", bw.outputs[0], det_mean, clamp=False),
                                                   -dna["roughness_variation"] * 6, clamp=False))
    rough = _math(nt, "ADD", rough, _math(nt, "MULTIPLY", _math(nt, "ADD", D, G), 0.5))
    metal = metal0
    if surf == "paint_metal":
        metal = _math(nt, "MULTIPLY", E, 0.9)
        rough = _math(nt, "SUBTRACT", rough, _math(nt, "MULTIPLY", E, 0.3))
    if R is not None:
        rough = _math(nt, "ADD", rough, _math(nt, "MULTIPLY", R, 0.4))
        metal = _math(nt, "MULTIPLY", metal if not isinstance(metal, float) else metal, _math(nt, "SUBTRACT", 1.0, R)) \
            if not isinstance(metal, float) else _math(nt, "MULTIPLY", metal, _math(nt, "SUBTRACT", 1.0, R))
    if isinstance(metal, float) and metal > 0:
        metal = _math(nt, "MULTIPLY", metal, _math(nt, "SUBTRACT", 1.0, _math(nt, "ADD", D, G)))
    return col, rough, metal


_BLUR = {}


def prefilter(m, surf, texel_m):
    """Blur the tiling maps of a material to the baked texel size (no moire from fine weaves)."""
    import surfaces
    if surf not in surfaces.PROPS:
        return
    tile = surfaces.tile_of(surf)
    for n in m.node_tree.nodes:
        if n.type != "TEX_IMAGE" or n.image is None or not n.image.name.endswith(("_c.png", "_n.png", "_c.exr", "_r.exr")):
            continue
        img = n.image
        w, h = img.size
        k = texel_m / (tile / w)  # texture pixels per baked texel
        if k <= 1.0:
            continue
        sigma = round(0.7 * k, 1)
        key = (img.name, sigma)
        try:
            ok = key in _BLUR and _BLUR[key].name in bpy.data.images
        except ReferenceError:
            ok = False
        if not ok:
            px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, img.channels)
            fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
            g = np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2))
            out = px.copy()
            for c in range(3):
                out[..., c] = np.real(np.fft.ifft2(np.fft.fft2(px[..., c]) * g))
            b = bpy.data.images.new(f"{img.name}_b{sigma}", w, h, alpha=False, float_buffer=True)
            b.colorspace_settings.name = img.colorspace_settings.name
            b.pixels.foreach_set(out.ravel())
            _BLUR[key] = b
        n.image = _BLUR[key]


def _const(nt, v):
    n = _n(nt, "ShaderNodeValue"); n.outputs[0].default_value = v
    return n.outputs[0]


def bake_asset(o, aid, group, surf_of_mat, size):
    """Bake color, normal and ORM for one asset. Returns (dna, paths)."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 16
    sc.cycles.use_denoising = False
    sc.render.bake.margin = 4
    sc.render.bake.use_clear = True

    dna = dna_for(aid, group, surf_of_mat)
    res = resolution(o, group)
    dna["resolution"] = res
    texel = math.sqrt(sum(p.area for p in o.data.polygons)) / (res * 0.8)
    dna["texel_mm"] = round(texel * 1000, 2)
    me = o.data
    uv0 = me.uv_layers.get("UVMap")
    if uv0 is not None:  # tiled maps: per-asset offset and rotation (not for directional patterns)
        rot = math.radians(dna["uv_rotation"])
        ox, oy = dna["uv_offset"]
        for p in me.polygons:
            m = me.materials[p.material_index]
            s = surf_of_mat.get(m.name)
            turn = 0 if s in DIRECTIONAL else rot
            c, sn = math.cos(turn), math.sin(turn)
            for li in p.loop_indices:
                u, v = uv0.data[li].uv
                uv0.data[li].uv = (u * c - v * sn + ox, u * sn + v * c + oy)
    lightmap_uv(o)
    bake_uv = me.uv_layers["Bake"]
    me.uv_layers.active = bake_uv
    bake_uv.active_render = True

    imgs = {k: bpy.data.images.new(f"{aid}_{k}", res, res, alpha=False, float_buffer=(k != "color"))
            for k in ("color", "normal", "ao", "rough", "metal")}
    imgs["color"].colorspace_settings.name = "sRGB"
    for k in ("normal", "ao", "rough", "metal"):
        imgs[k].colorspace_settings.name = "Non-Color"

    chans = {}
    for m in me.materials:
        nt = m.node_tree
        b = nt.nodes.get("Principled BSDF")
        s = surf_of_mat.get(m.name)
        if s is None:  # small labels and text: plain color, still gets wear
            s = "plain"
        prefilter(m, s, texel)
        col, rough, metal = wear_tree(m, s, dna, size)
        if isinstance(rough, float):
            rough = _const(nt, rough)
        if isinstance(metal, float):
            metal = _const(nt, metal)
        em = _n(nt, "ShaderNodeEmission")
        tgt = _n(nt, "ShaderNodeTexImage")
        uvn = _n(nt, "ShaderNodeUVMap", uv_map="Bake")
        nt.links.new(uvn.outputs["UV"], tgt.inputs["Vector"])
        nt.nodes.active = tgt
        outn = [n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"][0]
        chans[m.name] = dict(nt=nt, b=b, col=col, rough=rough, metal=metal, em=em, tgt=tgt, out=outn)
        dna["materials"][m.name] = s

    def run(kind, img):
        for c in chans.values():
            nt = c["nt"]
            c["tgt"].image = img
            if kind in ("color", "rough", "metal"):
                src = c["col"] if kind == "color" else c[kind]
                for l in list(c["em"].inputs["Color"].links):
                    nt.links.remove(l)
                if kind == "color":
                    nt.links.new(src, c["em"].inputs["Color"])
                else:
                    cc = _n(nt, "ShaderNodeCombineColor")
                    for i in range(3):
                        nt.links.new(src, cc.inputs[i])
                    nt.links.new(cc.outputs[0], c["em"].inputs["Color"])
                nt.links.new(c["em"].outputs[0], c["out"].inputs["Surface"])
            else:
                nt.links.new(c["b"].outputs[0], c["out"].inputs["Surface"])
        if kind in ("color", "rough", "metal"):
            bpy.ops.object.bake(type="EMIT", uv_layer="Bake")
        elif kind == "ao":
            sc.world = sc.world or bpy.data.worlds.new("w")
            sc.world.light_settings.distance = size * 0.15
            bpy.ops.object.bake(type="AO", uv_layer="Bake")
        else:
            bpy.ops.object.bake(type="NORMAL", normal_space="TANGENT", uv_layer="Bake")

    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True)
    bpy.context.view_layer.objects.active = o
    for k in ("color", "rough", "metal", "ao", "normal"):
        run(k, imgs[k])

    # pack ORM, save maps
    tdir = os.path.join(OUT, "baked", group); os.makedirs(tdir, exist_ok=True)
    px = lambda im: np.array(im.pixels[:], dtype=np.float32).reshape(res, res, 4)
    orm = np.ones((res, res, 4), np.float32)
    orm[..., 0] = np.clip(0.35 + 0.65 * px(imgs["ao"])[..., 0], 0, 1)  # soft contact shade, never black
    orm[..., 1] = np.clip(px(imgs["rough"])[..., 0], 0.05, 1)
    orm[..., 2] = np.clip(px(imgs["metal"])[..., 0], 0, 1)
    ormi = bpy.data.images.new(f"{aid}_orm", res, res, alpha=False)
    ormi.colorspace_settings.name = "Non-Color"
    ormi.pixels.foreach_set(orm.ravel())
    paths = {}
    for k, im in (("color", imgs["color"]), ("normal", imgs["normal"]), ("orm", ormi)):
        p = os.path.join(tdir, f"{aid}_{k}.png")
        im.filepath_raw = p; im.file_format = "PNG"
        if k == "normal":
            im.use_view_as_render = False
        im.save()
        paths[k] = p

    # final single material: the three maps on the Bake UV
    fm = bpy.data.materials.new(f"{aid}_pbr"); fm.use_nodes = True
    nt = fm.node_tree
    b = nt.nodes.get("Principled BSDF")
    uvn = _n(nt, "ShaderNodeUVMap", uv_map="Bake")
    def img_node(path, srgb):
        n = _n(nt, "ShaderNodeTexImage")
        n.image = bpy.data.images.load(path, check_existing=False)
        n.image.colorspace_settings.name = "sRGB" if srgb else "Non-Color"
        nt.links.new(uvn.outputs["UV"], n.inputs["Vector"])
        return n
    ci = img_node(paths["color"], True); nt.links.new(ci.outputs["Color"], b.inputs["Base Color"])
    oi = img_node(paths["orm"], False)
    sp = _n(nt, "ShaderNodeSeparateColor"); nt.links.new(oi.outputs["Color"], sp.inputs[0])
    nt.links.new(sp.outputs[1], b.inputs["Roughness"]); nt.links.new(sp.outputs[2], b.inputs["Metallic"])
    ni = img_node(paths["normal"], False)
    nm = _n(nt, "ShaderNodeNormalMap", uv_map="Bake"); nt.links.new(ni.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    g = bpy.data.node_groups.get("glTF Material Output")
    if g is None:
        g = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        g.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    gn = _n(nt, "ShaderNodeGroup"); gn.node_tree = g
    nt.links.new(sp.outputs[0], gn.inputs["Occlusion"])
    me.materials.clear()
    me.materials.append(fm)
    for p in me.polygons:
        p.material_index = 0
    for name in [l.name for l in me.uv_layers if l.name != "Bake"]:
        me.uv_layers.remove(me.uv_layers[name])
    me.uv_layers["Bake"].name = "UVMap"
    me.uv_layers.active = me.uv_layers["UVMap"]
    me.uv_layers["UVMap"].active_render = True
    for n in (uvn,):
        n.uv_map = "UVMap"
    nm.uv_map = "UVMap"
    o["texture_dna"] = json.dumps(dna)
    return dna, paths
