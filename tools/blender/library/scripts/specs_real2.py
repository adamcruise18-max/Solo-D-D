# Item visuals pass 2 (Adam 2026-12-16): each item posed and shaped like its real-world counterpart,
# the way survival games show it in an inspect view (whole object, label to the front, natural rest pose).
# Loaded after specs_real, so these replace earlier specs.
import math, random
from lib import box, cyl, sphere, torus, text, text_wrap, lathe, tube, bend_curve, mat, kenney
from specs_built import spec, C, SPECS, pill_bottle, carton
import specs_kenney
from specs_real import _loft

KS = specs_kenney.SPECS
for k in ("sports_drink", "desk_lamp", "candles", "waxed_cheese"):
    KS.pop(k, None)
R = random.Random(23)


def STEEL():
    return C("#b7bcc2", 0.3, 0.9)


# ---------- coils: a real hank of rope/hose/wire is a bundle of loops, not a flat spiral ----------
def hank(R0, r, loops, m, height=None, wobble=0.12, ties=None, tail=None, n=28):
    """Loops stacked in a loose bundle lying on the floor, with optional tie wraps and a loose tail."""
    height = height if height is not None else r * 2.2 * min(loops, 4)
    pts = []
    for i in range(int(loops * n) + 1):
        a = i / n * math.tau
        k = i / (loops * n)
        rr = R0 * (1 + wobble * math.sin(a * 2.3 + k * 9) * 0.5) + r * 1.1 * (i // n % 2)
        z = r + height * (0.5 + 0.5 * math.sin(k * math.pi * 3.1)) * 0.9 * (k < 1)
        pts.append((rr * math.cos(a), rr * math.sin(a), z))
    if tail:
        pts += tail
    tube(pts, r, m, verts=8)
    for a in (ties or []):
        torus(r * 3.2, r * 0.7, C("#2f3238", 0.6), loc=(R0 * math.cos(a), R0 * math.sin(a), r + height * 0.45),
              rot=(90, 0, math.degrees(a) + 90), major=12, minor=4)


@spec("rope")
def _():
    hank(0.15, 0.011, 7, C("#cfae7e", 0.95), height=0.07, ties=[0.3, math.pi + 0.3],
         tail=[(0.16, -0.1, 0.012), (0.21, -0.17, 0.012), (0.17, -0.24, 0.012)])


@spec("garden_hose")
def _():
    hank(0.17, 0.014, 5, C("#4f9a4a", 0.5), height=0.06,
         tail=[(0.2, -0.08, 0.014), (0.24, -0.16, 0.014)])
    cyl(0.02, 0.05, C("#c98a4e", 0.35, 0.8), loc=(0.25, -0.19, 0.014), rot=(90, 0, 25), verts=20, base=False)


@spec("extension_cord")
def _():
    hank(0.12, 0.007, 6, C("#e08a3c", 0.5), height=0.04, ties=[1.2],
         tail=[(0.13, -0.06, 0.007), (0.15, -0.12, 0.007)])
    box(0.045, 0.03, 0.028, C("#e08a3c", 0.5), loc=(0.15, -0.15, 0), bevel=0.008)
    for s in (-1, 1):
        box(0.003, 0.018, 0.012, STEEL(), loc=(0.15 + s * 0.008, -0.172, 0.009), bevel=0)


@spec("wiring")
def _():
    # a boxed coil of house wire with the end pulled out, plus a bag of wire nuts
    hank(0.11, 0.0045, 9, C("#e8c255", 0.5), height=0.05, ties=[0.5, 2.6, 4.7],
         tail=[(0.12, -0.05, 0.005), (0.2, -0.08, 0.005)])
    box(0.08, 0.06, 0.012, mat("bagclear", "#d9e4e8", 0.15), loc=(0.18, 0.1, 0), bevel=0.005)
    for k in range(5):
        cyl(0.006, 0.012, C(("#e8c255", "#c8524a", "#e08a3c")[k % 3], 0.5), loc=(0.16 + k * 0.01, 0.1, 0.012), verts=8, r2=0.004)


@spec("snare_wire")
def _():
    hank(0.06, 0.0015, 10, STEEL(), height=0.012, ties=[0.0])


# ---------- clothing: laid out the way you would see it on a floor or a shop table ----------
def garment(w, l, sleeve, hood_col, body, trim, zip_col):
    """Jacket laid flat, front up: rounded body, shoulders, sleeves angled down, collar or hood, zip."""
    # body as a lofted outline (shoulders wider than hem a little), thin and soft
    def ring(z, s):
        pts = []
        for i in range(24):
            a = i / 24 * math.tau
            x = math.cos(a); y = math.sin(a)
            xx = math.copysign(abs(x) ** 0.55, x) * w / 2 * (1 + 0.08 * max(0, y))
            yy = math.copysign(abs(y) ** 0.6, y) * l / 2
            pts.append((xx * s, yy * s, z))
        return pts
    _loft([ring(0.0, 1.0), ring(0.035, 0.99), ring(0.05, 0.94)], body, "body", subsurf=1)
    for sd in (-1, 1):
        x0 = sd * w * 0.46
        tube(bend_curve([(x0, l * 0.36, 0.03), (x0 + sd * w * 0.22, l * 0.18, 0.028), (x0 + sd * w * 0.3, -l * 0.25, 0.026)], 5),
             sleeve, body, verts=12)
        torus(sleeve * 0.95, sleeve * 0.25, trim, loc=(x0 + sd * w * 0.3, -l * 0.27, 0.026), rot=(80, 0, sd * -15), major=12, minor=4)
    box(0.012, l * 0.92, 0.008, zip_col, loc=(0, -l * 0.02, 0.048), bevel=0.002)
    for sd in (-1, 1):
        box(w * 0.22, 0.012, 0.006, trim, loc=(sd * w * 0.2, -l * 0.18, 0.05), bevel=0.002)
    if hood_col:
        sphere(0.13, hood_col, loc=(0, l * 0.5 + 0.03, 0.035), scale=(1.15, 0.75, 0.35))
        torus(0.11, 0.02, C("#d9c7a5", 0.95), loc=(0, l * 0.5 + 0.03, 0.05), major=16, minor=6)
    else:
        box(w * 0.45, 0.06, 0.03, trim, loc=(0, l * 0.5, 0.03), bevel=0.012)
    box(w * 0.98, 0.05, 0.02, trim, loc=(0, -l * 0.5 + 0.02, 0.0), bevel=0.008)


@spec("winter_coat")
def _():
    garment(0.5, 0.75, 0.065, C("#2f4366", 0.8), C("#3c5379", 0.8), C("#2f4366", 0.8), C("#b7bcc2", 0.3, 0.9))
    for z in range(4):  # quilted down baffles
        box(0.48, 0.006, 0.004, C("#2f4366", 0.8), loc=(0, -0.25 + z * 0.15, 0.049))


@spec("rain_jacket")
def _():
    garment(0.48, 0.72, 0.058, C("#d4ac43", 0.45), C("#e8c255", 0.45), C("#d4ac43", 0.45), C("#2f3238", 0.5))


@spec("gloves")
def _():
    # pair of insulated gloves lying palm down: palm, four fingers, thumb out to the side, cuff
    for s in (-1, 1):
        g, cuff = C("#5c4a3a", 0.85), C("#3d3f44", 0.85)
        x0 = s * 0.065
        box(0.085, 0.1, 0.028, g, loc=(x0, 0.0, 0), bevel=0.012, segs=3)
        for k in range(4):
            fx = x0 + (k - 1.5) * 0.021
            length = (0.065, 0.075, 0.072, 0.058)[k if s > 0 else 3 - k]
            tube([(fx, -0.045, 0.013), (fx, -0.045 - length, 0.012)], 0.0105, g, verts=10)
        tube(bend_curve([(x0 + s * 0.04, 0.0, 0.012), (x0 + s * 0.065, -0.03, 0.012), (x0 + s * 0.07, -0.07, 0.012)], 4), 0.012, g, verts=10)
        box(0.095, 0.07, 0.032, cuff, loc=(x0, 0.08, 0), bevel=0.012, segs=3)
        for k in range(4):
            box(0.096, 0.004, 0.033, C("#2f3238", 0.85), loc=(x0, 0.055 + k * 0.016, 0))


@spec("wool_socks")
def _():
    # pair of wool socks lying flat, each an L: ribbed cuff, leg, heel, foot, rounded toe
    for s, colr in ((-1, "#8a6bb0"), (1, "#7d8a4a")):
        w = C(colr, 0.95)
        x0 = s * 0.07
        t = tube(bend_curve([(x0, 0.17, 0.0), (x0, 0.02, 0.0), (x0 + s * 0.02, -0.03, 0.0), (x0 + s * 0.09, -0.07, 0.0),
                             (x0 + s * 0.16, -0.08, 0.0)], 6), 0.034, w, verts=16)
        t.scale = (1, 1, 0.5); t.location.z = 0.017
        sphere(0.034, w, loc=(x0 + s * 0.16, -0.08, 0.017), scale=(1.2, 1, 0.5))
        for k in range(4):
            torus(0.034, 0.004, C("#e9e4da", 0.95), loc=(x0, 0.13 + k * 0.012, 0.017), rot=(90, 0, 0), major=14, minor=4, )
        sphere(0.034, C("#e9e4da", 0.95), loc=(x0 + s * 0.006, -0.028, 0.017), scale=(1.05, 1.05, 0.52))


@spec("backpack")
def _():
    # day pack standing upright: rounded main bag, front pocket, top lid, side bottle pocket, straps
    c, d = C("#6d7a3e", 0.8), C("#56612f", 0.8)
    box(0.32, 0.2, 0.46, c, bevel=0.07, segs=4)
    box(0.24, 0.07, 0.2, d, loc=(0, -0.12, 0.05), bevel=0.03, segs=3)
    box(0.18, 0.004, 0.01, C("#2f3238"), loc=(0, -0.157, 0.21))
    box(0.31, 0.2, 0.08, d, loc=(0, 0.0, 0.42), bevel=0.04, segs=3)
    for s in (-1, 1):
        tube(bend_curve([(s * 0.09, 0.1, 0.44), (s * 0.12, 0.16, 0.28), (s * 0.1, 0.12, 0.06)], 5), 0.016, C("#2f3238", 0.7), verts=10)
        box(0.05, 0.1, 0.12, C("#56612f", 0.8), loc=(s * 0.175, 0, 0.04), bevel=0.02)
        box(0.02, 0.006, 0.04, C("#2f3238"), loc=(s * 0.06, -0.1, 0.38))
    tube(bend_curve([(-0.05, 0.02, 0.5), (0, 0.02, 0.535), (0.05, 0.02, 0.5)], 3), 0.01, C("#2f3238"))


# ---------- food and drink ----------
@spec("sports_drink")
def _():
    # 28 oz sports bottle: grip waist, wide label, sport cap
    b = mat("sportliquid", "#7fc8e8", 0.12)
    lathe([(0, 0.004), (0.03, 0), (0.037, 0.01), (0.037, 0.08), (0.031, 0.11), (0.035, 0.14), (0.037, 0.19),
           (0.025, 0.215), (0.016, 0.225), (0, 0.225)], b, verts=32)
    cyl(0.0375, 0.07, C("#e08a3c", 0.5), loc=(0, 0, 0.02), verts=32, bevel=0)
    cyl(0.019, 0.022, C("#e9e4da", 0.5), loc=(0, 0, 0.222), verts=24)
    cyl(0.01, 0.012, C("#e9e4da", 0.5), loc=(0, 0, 0.243), verts=16)
    text_wrap("BOLT", 0.022, C("#f6f1e6"), 0.0375, 0.055)


@spec("waxed_cheese")
def _():
    # small cheese wheel in red wax with one wedge cut out to show the cheese
    wax, cheese = C("#b8322b", 0.35), C("#e8c255", 0.7)
    lathe([(0, 0), (0.066, 0), (0.072, 0.012), (0.072, 0.053), (0.066, 0.065), (0, 0.065)], wax, verts=40)
    box(0.07, 0.05, 0.002, C("#e9e4da", 0.6), loc=(0, -0.01, 0.065))
    text("AGED", 0.014, C("#b8322b"), loc=(0, -0.01, 0.067), rot=(0, 0, 0), depth=0.0006)


@spec("candles")
def _():
    # open box of three pillar candles
    carton(0.2, 0.08, 0.06, C("#efe2c8"), C("#c8524a"), word=None)
    for k in range(3):
        x = (k - 1) * 0.062
        cyl(0.026, 0.11, C("#f4efe2", 0.7), loc=(x, 0, 0.02), verts=24, bevel=0.004)
        tube([(x, 0, 0.13), (x + 0.002, 0, 0.142)], 0.0015, C("#2f3238"))
    text("CANDLES", 0.016, C("#f6f1e6"), loc=(0, -0.043, 0.03))


# ---------- tools ----------
@spec("can_opener")
def _():
    # butterfly can opener: two long handles, round turning key, cutting wheel head
    st, grip = STEEL(), C("#c8524a", 0.5)
    for s in (-1, 1):
        box(0.13, 0.018, 0.014, grip, loc=(-0.035, s * 0.013, 0), rot=(0, 0, s * 3), bevel=0.006, segs=3)
        box(0.05, 0.014, 0.008, st, loc=(0.05, s * 0.01, 0.003), rot=(0, 0, s * 6), bevel=0.002)
    cyl(0.018, 0.01, st, loc=(0.075, 0, 0.0), verts=24)
    box(0.012, 0.05, 0.016, grip, loc=(0.075, 0, 0.022), bevel=0.005)
    cyl(0.006, 0.014, st, loc=(0.075, 0, 0.01), verts=16)


@spec("fishing_rod")
def _():
    # 2-piece rod broken down side by side, cork grip, spinning reel on the butt section
    cork, blank = C("#c49a62", 0.8), C("#3c5379", 0.35)
    tube([(-0.46, -0.012, 0.016), (-0.26, -0.012, 0.014)], 0.014, cork)
    tube([(-0.26, -0.012, 0.012), (0.46, -0.012, 0.007)], 0.006, blank)
    tube([(-0.44, 0.02, 0.006), (0.46, 0.02, 0.004)], 0.004, blank)
    for x in (-0.05, 0.15, 0.33):
        torus(0.007, 0.0013, STEEL(), loc=(x, -0.012, 0.02), rot=(0, 90, 0), major=10, minor=4)
    reel = C("#2f3238", 0.4, 0.5)
    box(0.012, 0.01, 0.03, reel, loc=(-0.22, -0.012, 0.016), bevel=0.003)
    cyl(0.04, 0.035, reel, loc=(-0.22, -0.012, 0.072), rot=(0, 90, 0), base=False, verts=24)
    cyl(0.033, 0.037, C("#e9e4da", 0.4), loc=(-0.205, -0.012, 0.072), rot=(0, 90, 0), base=False, verts=24, bevel=0)
    tube([(-0.235, -0.012, 0.072), (-0.235, -0.04, 0.072), (-0.235, -0.04, 0.09)], 0.002, STEEL())
    sphere(0.006, C("#e9e4da"), loc=(-0.235, -0.04, 0.094))


@spec("desk_lamp")
def _():
    # articulated desk lamp: round base, two arm sections with a spring, cone shade
    body = C("#2f4f6e", 0.45, 0.3)
    cyl(0.08, 0.025, body, verts=32, bevel=0.008)
    sphere(0.016, body, loc=(0.0, 0.03, 0.03))
    tube([(0, 0.03, 0.03), (0.02, -0.02, 0.2)], 0.008, body)
    sphere(0.014, body, loc=(0.02, -0.02, 0.2))
    tube([(0.02, -0.02, 0.2), (0.13, -0.05, 0.27)], 0.008, body)
    tube([(0.01, 0.0, 0.07), (0.02, -0.015, 0.16)], 0.003, STEEL())
    shade = cyl(0.06, 0.09, body, loc=(0.15, -0.06, 0.2), r2=0.025, verts=32, rot=(0, -28, 0))
    sphere(0.02, mat("bulb", "#fff3d0", 0.2, emit=0.6), loc=(0.135, -0.06, 0.205))


# ---------- pass 2b fixes after the view review ----------
@spec("flea_spray")
def _():
    # aerosol can: steel body, domed shoulder, clear cap over a nozzle
    body = C("#6da35a", 0.35, 0.3)
    lathe([(0, 0), (0.026, 0), (0.0325, 0.006), (0.0325, 0.15), (0.03, 0.165), (0.016, 0.178), (0.011, 0.182), (0, 0.182)],
          body, verts=32)
    cyl(0.033, 0.06, C("#e8c255"), loc=(0, 0, 0.05), verts=32, bevel=0)
    cyl(0.031, 0.045, mat("spraycap", "#e9e4da", 0.3), loc=(0, 0, 0.162), verts=28, bevel=0.006)
    text_wrap("NO FLEA", 0.014, C("#2f3238"), 0.033, 0.072)


@spec("bow")
def _():
    # recurve-style hunting bow lying flat: curved limbs, grip, taut string
    wood = C("#8a5d3b", 0.6)
    L, B = 0.46, 0.17
    pts = []
    for i in range(17):
        x = -L + 2 * L * i / 16
        t = abs(x) / L
        y = -B * (1 - t * t) + (0.03 * max(0, t - 0.85) / 0.15)  # tips flick back (recurve)
        pts.append((x, y, 0.02))
    tube(pts, 0.012, wood, verts=10)
    tip_y = pts[0][1]
    tube([(-L, tip_y, 0.02), (L, tip_y, 0.02)], 0.0035, C("#f1ece2", 0.5))
    box(0.11, 0.04, 0.04, C("#2f3238", 0.8), loc=(0, -B, 0.0), bevel=0.012, segs=2)


def _slab(profile_xz, thick, m, bevel=0.006, name="slab"):
    """Side profile (x, z) extruded across Y, centred on y=0, with soft edges."""
    import bpy, bmesh
    bm = bmesh.new()
    vs = [bm.verts.new((x, -thick / 2, z)) for x, z in profile_xz]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[e for e in r["geom"] if isinstance(e, bmesh.types.BMVert)], vec=(0, thick, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    o.data.materials.append(m)
    md = o.modifiers.new("bev", "BEVEL"); md.width = bevel; md.segments = 2; md.limit_method = "ANGLE"
    for p in o.data.polygons:
        p.use_smooth = True
    return o


@spec("rifle", rot=(-90, 0, 0))
def _():
    # bolt-action hunting rifle on its side: shaped walnut stock, blued barrel and action, scope
    wood, metal, pad = C("#8a5d3b", 0.55), C("#3d3f44", 0.35, 0.7), C("#2f2a26", 0.9)
    stock = [(-0.60, -0.055), (-0.60, 0.07), (-0.42, 0.072), (-0.30, 0.075), (-0.22, 0.058), (-0.17, 0.064),
             (0.30, 0.064), (0.33, 0.05), (0.32, 0.028), (0.0, 0.02), (-0.08, 0.018), (-0.12, -0.03),
             (-0.165, -0.035), (-0.18, 0.0), (-0.24, 0.0), (-0.60, -0.055)][:-1]
    _slab(stock, 0.042, wood, bevel=0.008, name="stock")
    box(0.016, 0.044, 0.128, pad, loc=(-0.608, 0, -0.055), bevel=0.004)           # recoil pad
    box(0.2, 0.034, 0.036, metal, loc=(-0.07, 0, 0.062), bevel=0.006)              # action
    tube([(0.02, 0, 0.078), (0.62, 0, 0.078)], 0.01, metal, verts=10)             # barrel
    cyl(0.005, 0.03, metal, loc=(-0.16, 0.022, 0.078), rot=(-90, 0, 0), verts=6, bevel=0)  # bolt handle
    sphere(0.008, metal, loc=(-0.16, 0.05, 0.078), segs=8, rings=5)
    # scope with two rings and bells
    sc = lathe([(0, 0.0), (0.02, 0.0), (0.02, 0.04), (0.013, 0.06), (0.013, 0.2), (0.022, 0.23), (0.022, 0.28), (0, 0.28)],
          metal, verts=14, loc=(-0.2, 0, 0.125))
    sc.rotation_euler = (0, math.radians(90), 0)
    for x in (-0.12, 0.0):
        box(0.014, 0.022, 0.03, metal, loc=(x, 0, 0.085), bevel=0.002)
    torus(0.02, 0.003, metal, loc=(-0.09, 0, 0.012), rot=(90, 0, 0), major=10, minor=4)  # trigger guard
    box(0.004, 0.006, 0.018, metal, loc=(-0.09, 0, 0.01))                            # trigger


# ---------- full trash bag (2026-12-22): sagging, lumpy body, gathered neck, tied ears ----------
def _bag(m, r=0.3, h=0.62, seed=5, lean=0.0, res=(40, 24)):
    """One full 13-gal bag: flat bottom, lumps from the contents, folds that run up to a tied neck."""
    import bpy, bmesh
    from mathutils import Vector, noise
    rr = random.Random(seed)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=res[0], ring_count=res[1], radius=1)
    o = bpy.context.active_object
    me = o.data
    bm = bmesh.new(); bm.from_mesh(me)
    off = Vector((rr.uniform(0, 50), rr.uniform(0, 50), rr.uniform(0, 50)))
    for v in bm.verts:
        x, y, z = v.co
        t = (z + 1) / 2                       # 0 bottom .. 1 top
        a = math.atan2(y, x)
        # body profile: wide sagging belly, narrowing to a gathered neck
        prof = (math.sin(min(t, 0.999) * math.pi) ** 0.55) * (1.0 - 0.75 * max(0, t - 0.62) / 0.38)
        prof = max(prof, 0.06 if t > 0.5 else 0)
        lump = noise.noise(Vector((x * 1.6, y * 1.6, z * 1.6)) + off) * 0.16
        fold = 0.06 * math.sin(a * 9 + t * 3) * max(0, t - 0.35) * 2   # plastic gathers toward the tie
        rad = r * prof * (1 + lump + fold)
        zz = h * 0.82 * t
        if t < 0.18:                         # full bags settle flat on the ground
            zz = h * 0.82 * 0.18 * (t / 0.18) ** 2
            rad *= 1.08
        v.co = Vector((math.cos(a) * rad * 1.12 + lean * zz, math.sin(a) * rad, zz))
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.clear(); me.materials.append(m)
    o.location = (0, 0, 0)
    # tied neck and two ears of the knot
    top = h * 0.82
    neck = cyl(0.028, 0.07, m, loc=(lean * top, 0, top - 0.02), r2=0.018, verts=10)
    for p in neck.data.polygons:
        p.use_smooth = True
    for s in (-1, 1):
        e = sphere(0.05, m, loc=(lean * top + s * 0.04, 0, top + 0.06), scale=(1.0, 0.35, 0.55), segs=12, rings=8)
        e.rotation_euler = (0, math.radians(s * 35), 0)
    return o


@spec("trash_bag")
def _():
    _bag(C("#1f2124", 0.3), seed=5, lean=0.06)


@spec("trash_pile")
def _():
    for i, (x, y, rr_, c, sd) in enumerate(((-0.4, 0.1, 0.32, "#1f2124", 3), (0.25, -0.15, 0.28, "#3c5379", 8),
                                             (0.3, 0.4, 0.25, "#1f2124", 11), (-0.1, -0.45, 0.21, "#6d7a3e", 17))):
        import bpy
        before = set(bpy.context.scene.objects)
        _bag(C(c, 0.3), r=rr_, h=rr_ * 2.05, seed=sd, lean=R.uniform(-0.08, 0.08), res=(22, 12))
        for o in set(bpy.context.scene.objects) - before:
            o.location.x += x; o.location.y += y
    box(0.42, 0.34, 0.3, C("#c49a62"), loc=(0.6, -0.4, 0), rot=(0, 0, 25), bevel=0.01)
    for i in range(8):
        cyl(0.033, 0.12, C(("#c8524a", "#4f86c6", "#e9e4da")[i % 3], 0.4, 0.4), loc=(R.uniform(-0.8, 0.8), R.uniform(-0.75, 0.75), 0.033),
            rot=(90, 0, R.uniform(0, 180)), verts=16, base=False)


# ---------- pair of sneakers (2026-12-26, Adam: "shoes don't look good") ----------
def _sneaker(x0, yaw, upper_m, sole_m, accent_m, lace_m):
    """Low canvas sneaker: thin flat rubber sole, white toe cap, laced vamp, padded collar."""
    from mathutils import Matrix
    from specs_real import _foot_ring
    R_ = lambda *r: _foot_ring(*r, n=24, p=2.4, heel_narrow=0.84)
    # (z, centre y, toe length, heel length, half width): toe toward -Y
    sole = [(0.0, 0.0, 0.142, 0.122, 0.045), (0.004, 0.0, 0.146, 0.126, 0.047), (0.02, 0.0, 0.146, 0.126, 0.047),
            (0.024, 0.0, 0.143, 0.123, 0.045)]
    upper = [(0.022, 0.0, 0.141, 0.121, 0.0445), (0.036, 0.0, 0.137, 0.12, 0.044), (0.047, 0.004, 0.12, 0.118, 0.042),
             (0.055, 0.012, 0.096, 0.113, 0.04), (0.062, 0.03, 0.07, 0.1, 0.038), (0.07, 0.05, 0.05, 0.082, 0.036)]
    parts = [_loft([R_(*r) for r in sole], sole_m, "sole", subsurf=0),
             _loft([R_(*r) for r in upper], upper_m, "upper", subsurf=1, cap_top=False)]
    # rubber toe cap over the front of the upper
    cap = [(0.021, 0.0, 0.1435, -0.085, 0.046), (0.034, 0.0, 0.1395, -0.085, 0.0455), (0.04, 0.0, 0.132, -0.09, 0.044)]
    parts.append(_loft([R_(*r) for r in cap], accent_m, "toecap", subsurf=0))
    # padded collar round the opening and a dark lining inside
    parts.append(torus(0.036, 0.007, upper_m, loc=(0, 0.062, 0.07), major=18, minor=6))
    parts[-1].scale = (1.0, 1.75, 1.0)
    parts.append(_loft([R_(0.035, 0.05, 0.048, 0.08, 0.034), R_(0.069, 0.05, 0.049, 0.081, 0.0345)],
                       C("#3a3d42", 0.9), "lining", subsurf=0))
    # tongue and laces
    parts.append(box(0.036, 0.075, 0.006, upper_m, loc=(0, -0.025, 0.06), rot=(-14, 0, 0), bevel=0.003))
    for k in range(5):
        y = -0.07 + k * 0.016
        z = 0.052 + k * 0.0045
        parts.append(tube([(-0.02, y, z), (0.0, y - 0.002, z + 0.004), (0.02, y, z)], 0.0022, lace_m, verts=5))
    M_ = Matrix.Translation((x0, 0, 0.0)) @ Matrix.Rotation(math.radians(yaw), 4, "Z")
    for o in parts:
        o.matrix_world = M_ @ o.matrix_world
    return parts


@spec("shoes")
def _():
    up, sole, acc, lace = C("#2c3e63", 0.85), C("#ece8e0", 0.7), C("#f1eee8", 0.6), C("#f3f1ec", 0.9)
    _sneaker(-0.06, 6, up, sole, acc, lace)
    _sneaker(0.065, -10, up, sole, acc, lace)


def _tri(m, y, z, r, f):
    """Flat warning triangle (point up) in the XZ plane at depth y, facing outward f."""
    import bpy, bmesh
    bm = bmesh.new()
    vs = [bm.verts.new((r * math.sin(a), y, z + r * math.cos(a))) for a in (0, 2.094, 4.189)]
    bm.faces.new(vs if f < 0 else list(reversed(vs)))
    me = bpy.data.meshes.new("tri"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("tri", me); bpy.context.collection.objects.link(o)
    me.materials.append(m)
    return o


# ---------- wet floor sign (2026-12-26): print sits on the panels, not in the air ----------
@spec("wet_floor_sign")
def _():
    from mathutils import Matrix
    yel, blk = C("#f2c230", 0.45), C("#1f2124", 0.5)
    tilt = 10
    for s in (-1, 1):
        objs = [box(0.3, 0.018, 0.66, yel, loc=(0, 0, 0), bevel=0.008)]   # panel, front face at y = -0.009
        f = -s  # outward side of this panel
        yy = f * 0.0098
        objs.append(box(0.27, 0.0012, 0.05, blk, loc=(0, yy, 0.56), bevel=0))              # black band
        objs.append(text("CAUTION", 0.032, yel, loc=(0, yy + f * 0.0007, 0.585), rot=(90, 0, 0 if f < 0 else 180), depth=0.0004))
        objs.append(_tri(blk, yy + f * 0.0003, 0.39, 0.085, f))
        objs.append(text("!", 0.07, yel, loc=(0, yy + f * 0.0009, 0.375), rot=(90, 0, 0 if f < 0 else 180), depth=0.0004))
        objs.append(text("WET FLOOR", 0.034, blk, loc=(0, yy, 0.2), rot=(90, 0, 0 if f < 0 else 180), depth=0.0006))
        # lean the panel and its print together about the panel foot
        M_ = Matrix.Translation((0, f * 0.12, 0)) @ Matrix.Rotation(math.radians(f * tilt), 4, "X")
        import bpy
        bpy.context.view_layer.update()
        for o in objs:
            o.matrix_world = M_ @ o.matrix_world
    box(0.14, 0.05, 0.035, yel, loc=(0, 0, 0.64), bevel=0.01)   # handle where the panels meet
