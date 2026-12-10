# Built assets, part 2: tools, gear, clothing and outdoor items (Kenney style, front -Y, Z up).
import math, random
from lib import box, cyl, sphere, torus, text, text_wrap, lathe, tube, bend_curve, mat
from specs_built import spec, C, SPECS, carton

R = random.Random(7)  # fixed seed: the same model every build


def coil(R0, r, turns, m, z0=0.0, dz=0.0, n=14, centre=(0, 0), flat=False):
    pts = []
    for i in range(int(turns * n) + 1):
        a = i / n * math.tau
        rr = R0 + (i / n * r * 2.1 if flat else 0)
        pts.append((centre[0] + rr * math.cos(a), centre[1] + rr * math.sin(a), z0 + r + (0 if flat else i / n * dz)))
    return tube(pts, r, m, verts=8)


# ---------- tools ----------
@spec("pry_bar")
def _():
    steel = C("#3c5379", 0.45, 0.6)
    tube(bend_curve([(-0.33, 0, 0.012), (0.24, 0, 0.012), (0.3, 0, 0.03), (0.33, 0, 0.07)], 4), 0.012, steel)
    tube([(-0.33, 0, 0.012), (-0.35, 0, 0.022)], 0.011, steel)


@spec("multitool")
def _():
    st = C("#b7bcc2", 0.3, 0.9)
    box(0.1, 0.028, 0.016, C("#c8524a", 0.4), bevel=0.005, segs=2)
    box(0.05, 0.018, 0.006, st, loc=(0.07, 0, 0.005), bevel=0.001)
    box(0.04, 0.012, 0.005, st, loc=(-0.065, 0.002, 0.012), rot=(0, 0, 25), bevel=0.001)


@spec("can_opener")
def _():
    st, grip = C("#b7bcc2", 0.3, 0.9), C("#c8524a", 0.5)
    for s in (-1, 1):
        box(0.15, 0.016, 0.012, grip, loc=(-0.03, s * 0.012, 0), rot=(0, 0, s * 4), bevel=0.005)
    cyl(0.024, 0.018, st, loc=(0.07, 0, 0), verts=12)
    box(0.04, 0.012, 0.012, grip, loc=(0.07, -0.035, 0.008), bevel=0.004)


@spec("toolkit")
def _():
    body, lid = C("#c8524a", 0.45), C("#a8432f", 0.45)
    box(0.46, 0.22, 0.16, body, bevel=0.015, segs=2)
    box(0.47, 0.23, 0.05, lid, loc=(0, 0, 0.16), bevel=0.012, segs=2)
    for s in (-1, 1):
        box(0.03, 0.015, 0.04, C("#b7bcc2", 0.3, 0.8), loc=(s * 0.16, -0.12, 0.13), bevel=0.003)
    tube(bend_curve([(-0.1, 0, 0.21), (-0.08, 0, 0.26), (0.08, 0, 0.26), (0.1, 0, 0.21)], 4), 0.014, C("#2f3238"))


@spec("hardware_parts")
def _():
    # small parts bin with screws/bolts
    box(0.3, 0.22, 0.07, C("#4f86c6", 0.5), bevel=0.01)
    box(0.28, 0.2, 0.004, C("#3c5379"), loc=(0, 0, 0.066))
    for i in range(14):
        x, y = R.uniform(-0.12, 0.12), R.uniform(-0.08, 0.08)
        if i % 2:
            cyl(0.006, 0.03, C("#b7bcc2", 0.3, 0.9), loc=(x, y, 0.07), rot=(90, 0, R.uniform(0, 180)), verts=6)
        else:
            cyl(0.01, 0.006, C("#9a9ea3", 0.3, 0.9), loc=(x, y, 0.07), verts=6)


@spec("pipe_fittings")
def _():
    cu = C("#c98a4e", 0.35, 0.8)
    for i, (x, y, a) in enumerate(((-0.15, 0.05, 10), (0.05, -0.06, -25), (0.15, 0.08, 70))):
        cyl(0.022, 0.26 if i == 0 else 0.16, cu, loc=(x, y, 0.022), rot=(90, 0, a), verts=12, base=False)
    tube(bend_curve([(0.0, 0.1, 0.03), (0.08, 0.1, 0.03), (0.08, 0.02, 0.03)], 4), 0.026, C("#9a9ea3", 0.35, 0.8))


@spec("wiring")
def _():
    coil(0.12, 0.008, 4, C("#e08a3c", 0.5), flat=True)
    coil(0.06, 0.006, 3, C("#4f86c6", 0.5), flat=True, centre=(0.16, 0.06))


@spec("extension_cord")
def _():
    coil(0.08, 0.01, 5, C("#e8a23c", 0.5), flat=True)
    box(0.05, 0.035, 0.03, C("#e8a23c", 0.5), loc=(0.13, -0.08, 0), bevel=0.006)
    for s in (-1, 1):
        box(0.003, 0.02, 0.01, C("#b7bcc2", 0.3, 0.9), loc=(0.17, -0.08 + s * 0.008, 0.01))


@spec("garden_hose")
def _():
    coil(0.15, 0.016, 4, C("#6da35a", 0.5), flat=True)
    cyl(0.022, 0.05, C("#c98a4e", 0.35, 0.8), loc=(0.22, -0.12, 0.016), rot=(90, 0, 30), verts=10, base=False)


@spec("rope")
def _():
    coil(0.12, 0.018, 3, C("#cfae7e", 0.9), flat=True)
    tube(bend_curve([(0.17, 0, 0.018), (0.2, -0.08, 0.018), (0.15, -0.15, 0.018)], 5), 0.018, C("#cfae7e", 0.9))


@spec("snare_wire")
def _():
    coil(0.06, 0.003, 6, C("#b7bcc2", 0.35, 0.9), flat=True)


@spec("fishing_line")
def _():
    cyl(0.05, 0.025, C("#4fa3a0", 0.4), verts=20, bevel=0.003)
    cyl(0.04, 0.026, C("#e9e4da", 0.3), verts=20, bevel=0)
    cyl(0.012, 0.028, C("#2f3238"), verts=10)


@spec("fishing_rod")
def _():
    cork, blank = C("#c49a62", 0.8), C("#3c5379", 0.4)
    tube([(-0.46, 0, 0.02), (-0.3, 0, 0.018)], 0.016, cork)
    tube([(-0.3, 0, 0.018), (0.47, 0, 0.008)], 0.007, blank)
    cyl(0.03, 0.03, C("#9a9ea3", 0.35, 0.8), loc=(-0.26, 0, 0.0), verts=12)
    for x in (-0.05, 0.15, 0.32):
        torus(0.008, 0.0015, C("#b7bcc2", 0.3, 0.9), loc=(x, 0, 0.004), rot=(0, 90, 0), major=10, minor=4)


@spec("bow")
def _():
    wood = C("#8a5d3b", 0.6)
    pts = [(math.sin(t) * 0.46, -0.06 * math.cos(t) * math.cos(t) - 0.0, 0.025) for t in [i / 12 * math.pi - math.pi / 2 for i in range(13)]]
    pts = [(p[0], -0.2 * (1 - (p[0] / 0.46) ** 2), p[2]) for p in pts]
    tube(pts, 0.014, wood)
    tube([(-0.46, 0, 0.025), (0.46, 0, 0.025)], 0.002, C("#e9e4da"))
    box(0.1, 0.035, 0.035, C("#2f3238", 0.8), loc=(0, -0.2, 0.008), bevel=0.01)


@spec("arrows")
def _():
    for i in range(3):
        y = (i - 1) * 0.022
        tube([(-0.35, y, 0.008), (0.33, y, 0.008)], 0.004, C("#b9875a", 0.7))
        cyl(0.008, 0.035, C("#9a9ea3", 0.3, 0.8), loc=(0.35, y, 0.008), rot=(0, 90, 0), r2=0.0, base=False, verts=6)
        for s in (-1, 1):
            box(0.06, 0.002, 0.014, C("#c8524a"), loc=(-0.32, y, 0.008 + s * 0.006), bevel=0)


@spec("rifle", rot=(-90, 0, 0))
def _():
    wood, metal = C("#8a5d3b", 0.6), C("#3d3f44", 0.35, 0.7)
    # stock (lying flat along X, on its side)
    box(0.32, 0.04, 0.11, wood, loc=(-0.32, 0, 0.0), bevel=0.012, segs=2)
    box(0.25, 0.035, 0.05, wood, loc=(0.0, 0, 0.04), bevel=0.01)
    box(0.12, 0.038, 0.06, metal, loc=(-0.11, 0, 0.06), bevel=0.006)
    tube([(-0.06, 0, 0.1), (0.48, 0, 0.1)], 0.011, metal)
    cyl(0.017, 0.16, metal, loc=(-0.16, 0, 0.14), rot=(0, 90, 0), base=False, verts=10)
    torus(0.022, 0.004, metal, loc=(-0.12, 0, 0.035), rot=(90, 0, 0), major=12, minor=4)


@spec("rifle_rounds")
def _():
    carton(0.15, 0.07, 0.04, C("#d9893a"), C("#2f3238"), word=None)
    for i in range(5):
        cyl(0.005, 0.03, C("#d9a54a", 0.3, 0.9), loc=(-0.05 + i * 0.025, 0, 0.04), verts=8, r2=0.003)


@spec("water_filter")
def _():
    # squeeze filter + pouch lying flat
    box(0.18, 0.32, 0.03, mat("pouch", "#7fb0d8", 0.25), loc=(0, 0.04, 0), bevel=0.014, segs=3)
    cyl(0.025, 0.12, C("#4f86c6", 0.45), loc=(0, -0.12, 0.028), rot=(90, 0, 0), verts=12, base=False)
    cyl(0.012, 0.03, C("#2f3238"), loc=(0, -0.2, 0.028), rot=(90, 0, 0), verts=10, base=False)


@spec("hand_warmers")
def _():
    for i, a in enumerate((-8, 10)):
        box(0.12, 0.18, 0.012, C("#e08a3c", 0.6), loc=(i * 0.13 - 0.06, 0, i * 0.004), rot=(0, 0, a), bevel=0.006, segs=2)
        box(0.07, 0.06, 0.002, C("#e8c255"), loc=(i * 0.13 - 0.06, -0.02, 0.012 + i * 0.004), rot=(0, 0, a))


@spec("paper_map")
def _():
    # folded map lying flat
    for k, c in enumerate(("#efe8d6", "#e3dbc6", "#efe8d6")):
        box(0.17, 0.093, 0.008, C(c, 0.9), loc=(0, (k - 1) * 0.093, k * 0.0005), bevel=0.001)
    box(0.06, 0.04, 0.001, C("#6da35a"), loc=(-0.03, 0.08, 0.008))
    box(0.05, 0.08, 0.001, C("#7fb0d8"), loc=(0.04, -0.02, 0.008))
    tube([(-0.08, -0.12, 0.009), (0.0, -0.02, 0.009), (0.07, 0.1, 0.009)], 0.002, C("#c8524a"))


@spec("plastic_sheet")
def _():
    lay = mat("film", "#c9dde6", 0.2)
    box(0.6, 0.26, 0.12, lay, bevel=0.05, segs=3)
    box(0.04, 0.27, 0.125, C("#e8c255"), loc=(-0.2, 0, 0), bevel=0.01)


@spec("tarp")
def _():
    blue = C("#3d6fa8", 0.7)
    box(0.35, 0.3, 0.11, blue, bevel=0.02, segs=2)
    for x in (-0.15, 0.15):
        for y in (-0.13, 0.13):
            torus(0.008, 0.002, C("#b7bcc2", 0.3, 0.9), loc=(x, y, 0.111), major=10, minor=4)


@spec("insulation")
def _():
    pink = C("#e39aa8", 0.95)
    for i in range(3):
        box(0.6, 0.3, 0.035, pink, loc=(0, 0, i * 0.036), bevel=0.01)
    box(0.12, 0.302, 0.11, C("#e9e4da"), loc=(0, 0, -0.001), bevel=0.004)
    text("R-13", 0.03, C("#c8524a"), loc=(0, -0.152, 0.055))


@spec("battery_module")
def _():
    box(0.5, 0.16, 0.7, C("#4a4f57", 0.45, 0.3), bevel=0.02, segs=2)
    box(0.44, 0.005, 0.5, C("#3a3e45"), loc=(0, -0.082, 0.08), bevel=0.003)
    for s in (-1, 1):
        cyl(0.02, 0.03, C("#c8524a" if s > 0 else "#2f3238"), loc=(s * 0.15, 0, 0.7), verts=10)
    box(0.1, 0.004, 0.04, mat("led", "#6da35a", 0.3, emit=1.0), loc=(0.15, -0.084, 0.62))
    text("48V", 0.05, C("#e9e4da"), loc=(-0.1, -0.085, 0.62))


@spec("generator")
def _():
    frame = C("#2f3238", 0.4, 0.6)
    box(0.42, 0.3, 0.3, C("#e8a23c", 0.45), loc=(0, 0, 0.06), bevel=0.03, segs=2)
    box(0.3, 0.2, 0.1, C("#e8a23c", 0.45), loc=(0.02, 0, 0.36), bevel=0.03, segs=2)
    cyl(0.04, 0.02, C("#2f3238"), loc=(0.05, 0, 0.46), verts=12)
    box(0.12, 0.005, 0.12, C("#2f3238"), loc=(-0.12, -0.153, 0.14), bevel=0.003)
    for x in (-0.25, 0.25):
        tube([(x, -0.19, 0.02), (x, -0.19, 0.42), (x, 0.19, 0.42), (x, 0.19, 0.02)], 0.014, frame)
    for y in (-0.19, 0.19):
        tube([(-0.25, y, 0.02), (0.25, y, 0.02)], 0.014, frame)


@spec("stove_kit")
def _():
    # camp stove on legs with a kettle on top
    st = C("#3d6a4a", 0.45, 0.3)
    box(0.55, 0.32, 0.12, st, loc=(0, 0, 0.42), bevel=0.02)
    box(0.55, 0.012, 0.25, st, loc=(0, 0.16, 0.54), bevel=0.004)
    for s in (-1, 1):
        box(0.012, 0.32, 0.15, st, loc=(s * 0.27, 0, 0.54), bevel=0.004)
    for x in (-0.24, 0.24):
        for y in (-0.13, 0.13):
            tube([(x, y, 0.42), (x * 1.2, y * 1.3, 0.0)], 0.01, C("#9a9ea3", 0.35, 0.8))
    for x in (-0.13, 0.13):
        torus(0.06, 0.006, C("#2f3238", 0.4, 0.6), loc=(x, 0, 0.545), major=12, minor=4)
    lathe([(0, 0), (0.07, 0), (0.08, 0.06), (0.05, 0.11), (0, 0.11)], C("#b7bcc2", 0.3, 0.9), loc=(0.13, 0, 0.55), verts=16)


@spec("rain_barrel")
def _():
    lathe([(0, 0), (0.28, 0), (0.3, 0.05), (0.31, 0.45), (0.3, 0.85), (0.28, 0.9), (0, 0.9)], C("#3d6fa8", 0.5), verts=24)
    for z in (0.25, 0.65):
        torus(0.31, 0.012, C("#345f91", 0.5), loc=(0, 0, z), major=24, minor=6)
    cyl(0.12, 0.02, C("#2f3238"), loc=(0, 0, 0.9), verts=16)
    cyl(0.015, 0.06, C("#c98a4e", 0.35, 0.8), loc=(0, -0.33, 0.12), rot=(90, 0, 0), verts=10, base=False)


@spec("broken_radio")
def _():
    # portable radio lying on its back, cracked front, antenna bent
    box(0.4, 0.11, 0.08, C("#7f5638", 0.6), bevel=0.012, segs=2)
    box(0.18, 0.06, 0.004, C("#2f3238", 0.8), loc=(-0.08, 0, 0.08))
    box(0.12, 0.04, 0.004, C("#d9e4e8", 0.2), loc=(0.1, 0.01, 0.08), rot=(0, 0, 8))
    tube([(0.18, 0.04, 0.08), (0.28, 0.04, 0.11), (0.37, 0.07, 0.09)], 0.004, C("#b7bcc2", 0.3, 0.9))


@spec("broken_bike")
def _():
    frame, tyre = C("#c8524a", 0.45, 0.3), C("#2f3238", 0.8)
    for x in (-0.55, 0.55):
        torus(0.33, 0.03, tyre, loc=(x, 0, 0.035), major=28, minor=6)
        torus(0.3, 0.008, C("#b7bcc2", 0.3, 0.9), loc=(x, 0, 0.035), major=24, minor=4)
        for k in range(8):
            a = k / 8 * math.pi
            tube([(x - 0.3 * math.cos(a), -0.3 * math.sin(a), 0.035), (x + 0.3 * math.cos(a), 0.3 * math.sin(a), 0.035)], 0.003, C("#b7bcc2", 0.3, 0.9))
    tube([(-0.55, 0, 0.05), (-0.1, -0.25, 0.05), (0.38, -0.3, 0.05), (0.55, 0, 0.05)], 0.02, frame)
    tube([(-0.55, 0, 0.05), (0.0, 0.05, 0.05), (-0.1, -0.25, 0.05)], 0.018, frame)
    tube([(0.0, 0.05, 0.05), (0.38, -0.3, 0.05)], 0.02, frame)
    box(0.14, 0.06, 0.04, C("#2f3238"), loc=(-0.12, -0.32, 0.03), bevel=0.015)
    tube([(0.45, -0.38, 0.05), (0.4, -0.42, 0.05), (0.33, -0.58, 0.05)], 0.012, C("#9a9ea3", 0.35, 0.8))


# ---------- clothing / bedding ----------
def folded(w, d, h, c, stripe=None):
    box(w, d, h, c, bevel=min(h * 0.4, 0.03), segs=3)
    if stripe:
        box(w * 1.004, d * 0.18, h * 1.01, stripe, loc=(0, -d * 0.25, -0.0005), bevel=min(h * 0.4, 0.03), segs=3)


@spec("blanket")
def _():
    folded(0.42, 0.31, 0.13, C("#8a5d3b", 0.95), C("#cfae7e", 0.95))


@spec("winter_coat")
def _():
    # coat laid flat: body, sleeves, hood
    c = C("#3c5379", 0.8)
    box(0.5, 0.75, 0.06, c, bevel=0.025, segs=2)
    for s in (-1, 1):
        box(0.2, 0.55, 0.05, c, loc=(s * 0.37, 0.07, 0), rot=(0, 0, s * -12), bevel=0.02, segs=2)
    sphere(0.12, C("#2f4366", 0.8), loc=(0, 0.38, 0.03), scale=(1.1, 0.8, 0.35))
    box(0.012, 0.7, 0.012, C("#b7bcc2", 0.3, 0.9), loc=(0, -0.02, 0.058))
    torus(0.12, 0.025, C("#cfae7e", 0.95), loc=(0, 0.38, 0.05), major=16, minor=6)


@spec("rain_jacket")
def _():
    c = C("#e8c255", 0.45)
    box(0.48, 0.72, 0.04, c, bevel=0.018, segs=2)
    for s in (-1, 1):
        box(0.2, 0.52, 0.035, c, loc=(s * 0.36, 0.07, 0), rot=(0, 0, s * -12), bevel=0.015, segs=2)
    sphere(0.11, C("#d4ac43", 0.45), loc=(0, 0.36, 0.02), scale=(1.1, 0.8, 0.3))
    box(0.01, 0.66, 0.01, C("#2f3238"), loc=(0, -0.02, 0.04))


@spec("winter_hat")
def _():
    knit = C("#c8524a", 0.95)
    lathe([(0, 0.0), (0.1, 0.0), (0.1, 0.06), (0.095, 0.12), (0.07, 0.17), (0.0, 0.19)], knit, verts=20)
    cyl(0.104, 0.05, C("#e9e4da", 0.95), verts=20, bevel=0.01)
    sphere(0.035, C("#e9e4da", 0.95), loc=(0, 0, 0.2))


@spec("gloves")
def _():
    for s in (-1, 1):
        g = C("#7f5638", 0.85)
        x = s * 0.06
        box(0.09, 0.15, 0.025, g, loc=(x, 0.02, 0), rot=(0, 0, s * -8), bevel=0.012, segs=2)
        box(0.03, 0.06, 0.022, g, loc=(x + s * 0.055, -0.03, 0), rot=(0, 0, s * -40), bevel=0.01, segs=2)
        box(0.095, 0.05, 0.028, C("#5c3d26", 0.85), loc=(x, 0.11, 0), rot=(0, 0, s * -8), bevel=0.01)


@spec("wool_socks")
def _():
    for s in (-1, 1):
        w = C("#8a6bb0" if s < 0 else "#7d8a4a", 0.95)
        x = s * 0.065
        box(0.09, 0.22, 0.025, w, loc=(x, 0.06, 0), bevel=0.012, segs=2)
        box(0.09, 0.13, 0.025, w, loc=(x, -0.09, 0), rot=(0, 0, s * 8), bevel=0.012, segs=2)
        box(0.092, 0.05, 0.027, C("#e9e4da", 0.95), loc=(x, 0.16, 0), bevel=0.01)


@spec("boots")
def _():
    for s in (-1, 1):
        x = s * 0.07
        leather, sole = C("#7f5638", 0.7), C("#2f3238", 0.8)
        box(0.1, 0.28, 0.04, sole, loc=(x, -0.02, 0), bevel=0.015)
        box(0.095, 0.24, 0.07, leather, loc=(x, -0.03, 0.035), bevel=0.03, segs=2)
        box(0.095, 0.11, 0.2, leather, loc=(x, 0.06, 0.035), bevel=0.025, segs=2)
        box(0.1, 0.115, 0.03, C("#cfae7e", 0.9), loc=(x, 0.06, 0.22), bevel=0.01)


@spec("backpack")
def _():
    c, d = C("#6d7a3e", 0.8), C("#56612f", 0.8)
    box(0.32, 0.2, 0.46, c, bevel=0.05, segs=3)
    box(0.24, 0.07, 0.18, d, loc=(0, -0.12, 0.06), bevel=0.03, segs=2)
    box(0.33, 0.21, 0.08, d, loc=(0, 0, 0.42), bevel=0.04, segs=2)
    for s in (-1, 1):
        tube(bend_curve([(s * 0.1, 0.1, 0.42), (s * 0.12, 0.15, 0.25), (s * 0.1, 0.11, 0.05)], 4), 0.015, C("#2f3238"))
    tube(bend_curve([(-0.06, 0, 0.5), (0, 0, 0.53), (0.06, 0, 0.5)], 3), 0.01, C("#2f3238"))


@spec("sleeping_bag")
def _():
    cyl(0.13, 0.46, C("#e08a3c", 0.7), loc=(0, 0, 0.13), rot=(0, 90, 0), verts=18, base=False, bevel=0.03)
    for x in (-0.12, 0.12):
        torus(0.132, 0.008, C("#2f3238"), loc=(x, 0, 0.13), rot=(0, 90, 0), major=18, minor=4)
    cyl(0.131, 0.04, C("#c26f2a", 0.7), loc=(0.23, 0, 0.13), rot=(0, 90, 0), verts=18, base=False, bevel=0)


@spec("stove_kit")  # replaces the camp stove above: a small wood stove kit with two pipe sections
def _():
    iron = C("#3d3f44", 0.5, 0.6)
    for x in (-0.2, 0.2):
        for y in (-0.15, 0.15):
            cyl(0.02, 0.12, iron, loc=(x, y, 0), verts=8)
    box(0.5, 0.4, 0.42, iron, loc=(0, 0, 0.12), bevel=0.03, segs=2)
    box(0.26, 0.01, 0.2, mat("stoveglass", "#4a3a30", 0.2), loc=(0, -0.205, 0.2), bevel=0.004)
    box(0.03, 0.02, 0.08, METAL_(), loc=(0.17, -0.215, 0.24), bevel=0.004)
    box(0.18, 0.004, 0.07, C("#e9e4da"), loc=(0, -0.203, 0.44))
    box(0.18, 0.005, 0.02, C("#c8524a"), loc=(0, -0.204, 0.49))
    cyl(0.065, 0.08, iron, loc=(0.05, 0.05, 0.54), verts=14)
    for k, x in enumerate((0.2, 0.36)):
        cyl(0.07, 0.42, C("#8d949c", 0.4, 0.8), loc=(x, -0.32, 0.07), rot=(90, 0, 10), verts=14, base=False)
        cyl(0.06, 0.425, C("#5a5f66", 0.4, 0.8), loc=(x, -0.32, 0.07), rot=(90, 0, 10), verts=14, base=False, bevel=0)


def METAL_():
    return C("#b7bcc2", 0.35, 0.8)
