# Texture pass (Adam 2026-12-16): give each material the surface of its real-world counterpart.
# A surface = a soft tiling detail map (multiplied with the flat color) + a normal map + real
# roughness and metalness. Maps come from texgen.py (textures/<surface>_c.png, _n.png).
import os, colorsys
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(os.path.dirname(HERE), "textures")

# surface: (roughness, metalness, tile size in meters, normal strength)
PROPS = dict(
    wood=(0.7, 0, 0.35, 0.6), metal=(0.45, 1, 0.2, 0.2), paint_metal=(0.45, 0, 0.3, 0.15),
    plastic=(0.45, 0, 0.25, 0.1), rubber=(0.85, 0, 0.08, 0.3), cardboard=(0.9, 0, 0.25, 0.3),
    paper=(0.85, 0, 0.2, 0.1), fabric=(0.9, 0, 0.06, 0.7), nylon=(0.6, 0, 0.12, 0.5),
    knit=(0.95, 0, 0.1, 0.8), leather=(0.6, 0, 0.12, 0.4), plush=(0.95, 0, 0.1, 0.4),
    wax=(0.4, 0, 0.2, 0.1), ceramic=(0.25, 0, 0.3, 0.05), foam=(0.8, 0, 0.15, 0.4),
    carpet=(0.95, 0, 0.2, 0.5), rope=(0.9, 0, 0.05, 0.9), film=(0.35, 0, 0.2, 0.15),
    tile=(0.95, 0, 0.6, 0.5), concrete=(0.9, 0, 0.4, 0.3),
    bark=(0.9, 0, 0.8, 1.0), rust=(0.85, 0, 1.0, 1.0),  # photo maps only
)

# asset id: (main surface, {hex color: surface}). Rules, in order: a hex listed here; a metal
# material -> metal; a small part (< 3 % of the area, labels and text) keeps a plain color;
# else the main surface.
SURF = {
    # ---- items ----
    "antibiotics": ("plastic", {}), "arrows": ("plastic", {}),
    "backpack": ("fabric", {"#2f3238": "nylon"}), "bandages": ("paper", {}),
    "batteries": ("paint_metal", {"#e8c255": "paper"}), "battery_module": ("paint_metal", {}),
    "blanket": ("knit", {}), "bleach": ("plastic", {}),
    "book_cooking": ("paper", {}), "book_first_aid": ("paper", {}), "book_repair": ("paper", {}),
    "book_survival": ("paper", {}),
    "boots": ("leather", {"#2f2a26": "rubber", "#e3d3b4": "plush", "#c8a35a": "rope"}),
    "bow": ("wood", {"#f1ece2": "rope", "#2f3238": "leather"}),
    "broken_bike": ("paint_metal", {"#2f3238": "rubber"}), "broken_radio": ("plastic", {}),
    "can_opener": ("plastic", {}), "candles": ("wax", {"#efe2c8": "paper", "#c8524a": "paper"}),
    "canned_food": ("paper", {"grey": "metal"}), "canned_fruit": ("paper", {"grey": "metal"}),
    "chips": ("film", {}), "comfort": ("paper", {}), "cooking_pot": ("plastic", {"grey": "metal"}),
    "desk_lamp": ("paint_metal", {"#fff3d0": "plastic"}), "dog_food": ("paper", {}),
    "dry_food": ("fabric", {}), "duct_tape": ("fabric", {"#cfae7e": "cardboard"}),
    "energy_bar": ("film", {}), "extension_cord": ("rubber", {}),
    "firewood": ("wood", {"#f2be9e": "bark", "#fbedde": "wood"}), "first_aid": ("plastic", {}),
    "fishing_line": ("plastic", {}),
    "fishing_rod": ("plastic", {"#2f3238": "paint_metal", "#c49a62": "foam"}),
    "flashlight": ("paint_metal", {"#2f3238": "rubber", "#f3e7a8": "plastic"}),
    "flea_spray": ("paint_metal", {"#e9e4da": "plastic", "#e8c255": "paper"}),
    "formula": ("plastic", {}), "garden_hose": ("rubber", {}), "gas_can": ("plastic", {}),
    "generator": ("paint_metal", {"#2f3238": "paint_metal"}),
    "gloves": ("fabric", {"#5c4a3a": "leather", "#2f3238": "knit"}), "hand_warmers": ("paper", {}),
    "hardware_parts": ("plastic", {}), "ibuprofen": ("plastic", {}), "instant_noodles": ("paper", {}),
    "insulation": ("foam", {}), "jerky": ("film", {}), "knife": ("wood", {}), "lighter": ("plastic", {}),
    "matches": ("paper", {"#cfae7e": "wood"}), "metal_bin": ("metal", {}),
    "multitool": ("plastic", {}), "oatmeal": ("paper", {}), "ors": ("paper", {}),
    "pain_pills": ("plastic", {}), "paper_map": ("paper", {}), "peanut_butter": ("plastic", {}),
    "pipe_fittings": ("metal", {}), "plastic_sheet": ("film", {"#c49a62": "cardboard"}),
    "propane_1lb": ("paint_metal", {"#4f86c6": "paint_metal", "#e9e4da": "paper"}),
    "pry_bar": ("paint_metal", {"#3c5379": "paint_metal"}), "radio": ("plastic", {}),
    "rain_barrel": ("plastic", {}), "rain_jacket": ("nylon", {}),
    "rifle": ("wood", {"#2f2a26": "rubber"}), "rifle_rounds": ("paper", {}),
    "rope": ("rope", {}), "saline": ("film", {}), "scrap_wood": ("wood", {}), "seeds": ("paper", {}),
    "sleeping_bag": ("nylon", {}), "snacks": ("paper", {}), "snare_wire": ("metal", {}),
    "soap": ("wax", {}), "soda": ("plastic", {}), "sports_drink": ("plastic", {}),
    "stove_kit": ("paint_metal", {"#3d3f44": "paint_metal", "#5a5f66": "paint_metal", "#4a3a30": "cardboard"}),
    "tarp": ("nylon", {}), "toilet_paper": ("paper", {"#c49a62": "cardboard"}),
    "toolkit": ("paint_metal", {}), "toothpaste": ("plastic", {}),
    "trash_bags": ("paper", {"#2f3238": "film"}), "vitamins": ("plastic", {}),
    "water_bottle": ("plastic", {}), "water_filter": ("plastic", {}), "water_tablets": ("plastic", {}),
    "waxed_cheese": ("wax", {}), "winter_coat": ("nylon", {"#d9c7a5": "plush"}),
    "winter_hat": ("knit", {}), "wiring": ("plastic", {}), "wool_socks": ("knit", {}),
    "wooden_chair": ("wood", {}), "old_toaster": ("metal", {"#dfeaec": "metal", "#a3b6b6": "plastic"}),
    # ---- props ----
    "basket": ("plastic", {"grey": "metal"}), "box_stack": ("cardboard", {}), "bookshelf": ("wood", {}),
    "cardboard_box": ("cardboard", {}), "ceiling_tile": ("tile", {}),
    "chair": ("wood", {"#f9a39e": "fabric"}), "clothes_pile": ("fabric", {}),
    "covered_body": ("fabric", {}), "curtain": ("fabric", {}), "dish_stack": ("ceramic", {"grey": "ceramic"}),
    "fire_extinguisher": ("paint_metal", {"#e9e4da": "paper", "#2f3238": "rubber"}),
    "glass_shards": ("ceramic", {}), "gurney": ("metal", {"#4fa3a0": "plastic", "#e9e4da": "fabric"}),
    "helmet_rack": ("fabric", {"#8a5d3b": "wood", "#c8524a": "plastic"}),
    "hose_reel": ("paint_metal", {"#e9e4da": "fabric"}),
    "iv_stand": ("metal", {"#d9ecf2": "film", "#2f3238": "rubber"}), "kids_toy": ("plush", {}),
    "kitchen_counter_items": ("plastic", {"#a3b6b6": "metal"}),
    "lamp": ("fabric", {"#dfeaec": "ceramic"}), "locker_row": ("paint_metal", {}),
    "magazine": ("paper", {}), "mail_pile": ("paper", {}), "medical_cart": ("plastic", {"#9a9ea3": "metal"}),
    "mop_bucket": ("plastic", {}), "office_chair": ("fabric", {"#a3b6b6": "plastic"}),
    "old_phone": ("plastic", {}), "pallet": ("wood", {}), "paper_scatter": ("paper", {}),
    "potted_plant_dead": ("concrete", {"#f3cca8": "ceramic", "#d7b495": "ceramic"}),
    "price_strip": ("plastic", {}),
    "proj_filter_station": ("wood", {"#e9e4da": "plastic", "#4f86c6": "plastic"}),
    "proj_home_battery": ("paint_metal", {}), "proj_second_battery": ("paint_metal", {}),
    "proj_insulate_living": ("foam", {"#c9ced4": "metal", "#e8e2d4": "paper"}),
    "proj_led_lights": ("metal", {"#fff3d0": "plastic"}), "proj_med_cabinet": ("wood", {"#dfeaec": "metal"}),
    "proj_rain_barrels": ("plastic", {"#9a9ea3": "concrete"}),
    "proj_rocket_stove": ("metal", {"#9a7a58": "concrete"}), "proj_sealed_store": ("metal", {}),
    "proj_sick_room": ("fabric", {"#e9e4da": "fabric"}),
    "proj_wood_stove": ("paint_metal", {"#3d3f44": "paint_metal", "#9a6a44": "wood"}),
    "rug": ("carpet", {}), "shoes": ("fabric", {"#e9e4da": "rubber"}),
    "shopping_cart": ("plastic", {"grey": "metal"}), "trash_bag": ("film", {}),
    "trash_pile": ("film", {"#c49a62": "cardboard"}), "traffic_cone": ("rubber", {"grey": "rubber"}),
    "tv": ("plastic", {}), "wall_clock": ("wood", {"#efe8d6": "paper"}),
    "wall_frame": ("wood", {"#efe8d6": "paper", "#7fb0d8": "paper", "#6da35a": "paper", "#7f8c99": "paper"}),
    "wet_floor_sign": ("plastic", {}), "wheelchair": ("paint_metal", {"#2f3238": "rubber", "#3c5379": "fabric"}),
    "register": ("plastic", {"grey": "plastic"}),
    # ---- fixtures ----
    "bed": ("fabric", {"#f3cca8": "wood"}), "bench": ("wood", {}),
    "cabinet": ("wood", {"#dfeaec": "plastic"}), "checkout": ("plastic", {"#f3cca8": "wood", "grey": "metal"}),
    "coolers": ("plastic", {"grey": "metal"}), "counter": ("wood", {"#dfeaec": "ceramic"}),
    "desk": ("wood", {}), "dresser": ("wood", {}), "fridge": ("paint_metal", {}),
    "locker": ("paint_metal", {}), "rack": ("paint_metal", {"grey": "paint_metal"}),
    "rx_counter": ("plastic", {}), "sofa": ("fabric", {"#f3cca8": "wood"}), "table": ("wood", {}),
    "tub": ("ceramic", {}), "toilet": ("ceramic", {}), "sink": ("wood", {"#dfeaec": "ceramic"}),
    "washer": ("paint_metal", {}), "dryer": ("paint_metal", {}), "dining_chair": ("wood", {}),
}


# Kenney furniture kit materials by name, in its pale toy palette -> real colors (2026-12-22 review:
# pink-beige wood and pink fabric read as toys next to the photo textures).
_OAK = "#9c6a41"
KENNEY_REAL = {
    "wood": {a: _OAK for a in ("wooden_chair", "dining_chair", "chair", "bench", "cabinet", "sink", "desk",
                               "dresser", "table", "bed", "bookshelf", "counter", "checkout", "sofa",
                               "proj_med_cabinet", "wall_frame", "wall_clock")},
    "carpet": {"sofa": "#6d6760", "chair": "#6d6760", "bed": "#7d8a9a", "rug": "#8a4b3c", "office_chair": "#3a3d42"},
    "carpetDarker": {"rug": "#5e3229"},
    "carpetWhite": {"bed": "#d9d4c8"},
}
for _a in ("cardboard_box", "box_stack"):  # Kenney boxes use the wood material as cardboard
    KENNEY_REAL["wood"][_a] = "#b48c5c"

# Colors that are far from the real thing (Kenney palette): old hex -> real hex.
RECOLOR = {
    "firewood": {"#f2be9e": "#7a5638", "#fbedde": "#d9b48a"},  # bark, cut ends
}


def _hex(lin):
    s = [c * 12.92 if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055 for c in lin[:3]]
    return "#%02x%02x%02x" % tuple(int(max(0, min(1, c)) * 255 + 0.5) for c in s)


def _bsdf(m):
    return m.node_tree.nodes.get("Principled BSDF") if m and m.use_nodes else None


def _image_of(m):
    b = _bsdf(m)
    if not b:
        return None
    link = b.inputs["Base Color"].links
    n = link[0].from_node if link else None
    return n.image if n is not None and n.type == "TEX_IMAGE" else None


def flatten_palette(o):
    """Kenney palette (colormap) materials -> one flat-color material per sampled color."""
    from lib import mat
    me = o.data
    uv = me.uv_layers.active
    if uv is None:
        return
    cache, newmats = {}, {}
    for i, m in enumerate(list(me.materials)):
        img = _image_of(m)
        if img is None:
            continue
        if img.name not in cache:
            w, h = img.size
            cache[img.name] = (np.array(img.pixels[:]).reshape(h, w, img.channels), w, h)
        px, w, h = cache[img.name]
        b = _bsdf(m)
        rough = b.inputs["Roughness"].default_value
        for p in me.polygons:
            if p.material_index != i:
                continue
            u = sum(uv.data[li].uv[0] for li in p.loop_indices) / p.loop_total
            v = sum(uv.data[li].uv[1] for li in p.loop_indices) / p.loop_total
            c = px[min(h - 1, int((v % 1) * h)), min(w - 1, int((u % 1) * w))][:3]
            hx = "#%02x%02x%02x" % tuple(int(x * 255 + 0.5) for x in c)
            if hx not in newmats:
                nm = mat("k" + hx, hx, rough, 0.0)
                if nm.name not in [x.name for x in me.materials]:
                    me.materials.append(nm)
                newmats[hx] = [x.name for x in me.materials].index(nm.name)
            p.material_index = newmats[hx]
    # drop the palette materials that are now unused
    used = {p.material_index for p in me.polygons}
    for i in reversed(range(len(me.materials))):
        if i not in used:
            me.materials.pop(index=i)


def _grey(hx):
    r, g, b = (int(hx[i:i + 2], 16) / 255 for i in (1, 3, 5))
    return colorsys.rgb_to_hsv(r, g, b)[1] < 0.25


def surface_of(aid, m, share):
    main, over = SURF.get(aid, ("plastic", {}))
    b = _bsdf(m)
    hx = _hex(b.inputs["Base Color"].default_value)
    if hx in over:
        return over[hx]
    if "grey" in over and _grey(hx) and m.name.startswith("k#"):
        return over["grey"]
    if b.inputs["Metallic"].default_value >= 0.5:
        return "metal"
    if share < 0.03:
        return None
    return main


def box_uv(o, tiles):
    """World-size box projection; the long axis of the asset runs along U (wood grain, brushing)."""
    me = o.data
    uv = me.uv_layers.get("UVMap") or me.uv_layers.active or me.uv_layers.new(name="UVMap")
    uv.name = "UVMap"  # dress() reads this layer by name
    co = np.array([v.co[:] for v in me.vertices])
    ext = co.max(0) - co.min(0)
    order = list(np.argsort(-ext))  # longest axis first
    for p in me.polygons:
        n = int(np.argmax(np.abs(p.normal[:])))
        ax = [a for a in order if a != n][:2]
        t = tiles.get(p.material_index, 0.25)
        for li in p.loop_indices:
            c = co[me.loops[li].vertex_index]
            uv.data[li].uv = (c[ax[0]] / t, c[ax[1]] / t)


_PHOTO = None


def photo(surf):
    """Photo map entry (textures/photo_index.json from photo.py) for a surface, or None."""
    global _PHOTO
    if _PHOTO is None:
        import json
        f = os.path.join(TEX, "photo_index.json")
        _PHOTO = json.load(open(f)) if os.path.exists(f) else {}
    return _PHOTO.get(surf)


def tile_of(surf):
    ph = photo(surf)
    return ph["tile_m"] if ph else PROPS[surf][2]


def _img(name, srgb, ext=".png"):
    p = os.path.join(TEX, name + ext)
    img = bpy.data.images.load(p, check_existing=True)
    img.colorspace_settings.name = "sRGB" if srgb else "Non-Color"
    return img


def dress(m, surf, size_hint=None):
    """Turn a flat material into a textured one: color x detail map, normal map, real roughness."""
    rough, metal, tile, nstr = PROPS[surf]
    ph = photo(surf)
    if ph:
        nstr = ph["normal_strength"]
    nt = m.node_tree
    b = _bsdf(m)
    col = tuple(b.inputs["Base Color"].default_value)
    for n in [n for n in nt.nodes if n.type in ("TEX_IMAGE", "MIX", "MIX_RGB", "NORMAL_MAP", "TEX_COORD", "MAPPING", "UVMAP")]:
        nt.nodes.remove(n)
    # tiled maps read the box-projected "UVMap" layer by name (the bake adds a second layer)
    uvn = nt.nodes.new("ShaderNodeUVMap"); uvn.uv_map = "UVMap"
    tc = nt.nodes.new("ShaderNodeTexImage")
    tc.image = _img(surf + "_c", False, ".exr") if ph else _img(surf + "_c", True)
    nt.links.new(uvn.outputs["UV"], tc.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.inputs[6].default_value = col  # A
    nt.links.new(tc.outputs["Color"], mix.inputs[7])  # B
    nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = _img(surf + "_n", False)
    nt.links.new(uvn.outputs["UV"], tn.inputs["Vector"])
    nm = nt.nodes.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = nstr
    nm.uv_map = "UVMap"
    nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    if ph and os.path.exists(os.path.join(TEX, surf + "_r.exr")):
        tr = nt.nodes.new("ShaderNodeTexImage"); tr.image = _img(surf + "_r", False, ".exr")
        nt.links.new(uvn.outputs["UV"], tr.inputs["Vector"])
        tr.label = "photo_r"  # bake.wear_tree adds it to the roughness
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    m["surface"] = surf
    m["photo"] = ph["asset"] if ph else ""


def apply(o, aid):
    """Texture pass for one finished asset (after finalize, before export). Returns {material: surface}."""
    flatten_palette(o)
    me = o.data
    area = {}
    for p in me.polygons:
        area[p.material_index] = area.get(p.material_index, 0) + p.area
    tot = sum(area.values()) or 1
    tiles, used = {}, {}
    for i, m in enumerate(me.materials):
        if not _bsdf(m):
            continue
        s = surface_of(aid, m, area.get(i, 0) / tot)
        if s is None:
            continue
        # a material shared by two assets must not be dressed twice in one run
        if m.get("surface") != s:
            new = RECOLOR.get(aid, {}).get(_hex(_bsdf(m).inputs["Base Color"].default_value)) \
                or KENNEY_REAL.get(m.name.split(".")[0], {}).get(aid)
            if new:
                h = new.lstrip("#")
                lin = [(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
                       for c in (int(h[k:k + 2], 16) / 255 for k in (0, 2, 4))]
                _bsdf(m).inputs["Base Color"].default_value = (*lin, 1)
            elif s == "metal" and m.name.startswith("k#"):
                # Kenney palette greys are blue-tinted; real steel and chrome are neutral and light
                c = _bsdf(m).inputs["Base Color"].default_value
                lum = max(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], 0.35)
                _bsdf(m).inputs["Base Color"].default_value = (lum, lum * 1.01, lum * 1.03, 1)
            dress(m, s)
        tiles[i] = tile_of(s)
        used[m.name] = s
    box_uv(o, tiles)
    return used
