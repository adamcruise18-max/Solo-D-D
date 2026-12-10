# Built assets, part 3: room props, home projects and the last two fixtures (Kenney style).
import math, random
from lib import box, cyl, sphere, torus, text, lathe, tube, bend_curve, mat
from specs_built import spec, C, carton
from specs_built2 import coil, folded

R = random.Random(11)
METAL = lambda c="#b7bcc2": C(c, 0.35, 0.8)


def wheel(x, y, r=0.05, m=None):
    torus(r * 0.75, r * 0.3, m or C("#2f3238", 0.8), loc=(x, y, r), rot=(90, 0, 0), major=12, minor=6)


def legs_frame(w, d, z, r, m):
    for x in (-w / 2, w / 2):
        for y in (-d / 2, d / 2):
            tube([(x, y, 0.06), (x, y, z)], r, m)


# ---------- debris and litter ----------
@spec("ceiling_tile")
def _():
    t = C("#e3ddd0", 0.95)
    box(0.6, 0.6, 0.015, t, loc=(-0.15, 0.1, 0), rot=(0, 0, 12))
    box(0.5, 0.42, 0.015, t, loc=(0.2, -0.2, 0.0), rot=(6, 0, -20))
    box(0.25, 0.2, 0.015, t, loc=(0.32, 0.25, 0.0), rot=(0, 4, 40))
    for i in range(6):
        box(0.05, 0.04, 0.012, t, loc=(R.uniform(-0.4, 0.4), R.uniform(-0.4, 0.4), 0), rot=(0, 0, R.uniform(0, 90)))


@spec("glass_shards", fit="exact")
def _():
    g = mat("glass", "#bfe0e6", 0.05)
    for i in range(28):
        s = R.uniform(0.02, 0.09)
        box(s, s * R.uniform(0.4, 1.0), 0.004, g, loc=(R.uniform(-0.7, 0.7) * R.random(), R.uniform(-0.6, 0.6) * R.random(), 0),
            rot=(0, 0, R.uniform(0, 180)), bevel=0)


@spec("paper_scatter", fit="exact")
def _():
    for i in range(22):
        c = ("#efe8d6", "#e3dbc6", "#f4efe2", "#d9e4e8")[i % 4]
        box(0.21, 0.28, 0.002, C(c, 0.9), loc=(R.uniform(-0.85, 0.85), R.uniform(-0.65, 0.65), i * 0.0008),
            rot=(0, 0, R.uniform(0, 180)), bevel=0)


@spec("mail_pile")
def _():
    for i in range(9):
        w, h = R.choice(((0.24, 0.11), (0.23, 0.16), (0.3, 0.22)))
        c = ("#efe8d6", "#e9d9b8", "#f4efe2", "#d9b98a")[i % 4]
        box(w, h, 0.003, C(c, 0.9), loc=(R.uniform(-0.1, 0.1), R.uniform(-0.08, 0.08), i * 0.003), rot=(0, 0, R.uniform(-40, 40)), bevel=0)


@spec("magazine")
def _():
    box(0.21, 0.28, 0.006, C("#efe8d6", 0.5), rot=(0, 0, 10), bevel=0.001)
    box(0.2, 0.15, 0.001, C("#4fa3a0", 0.4), loc=(0.0, 0.04, 0.006), rot=(0, 0, 10))
    box(0.21, 0.28, 0.004, C("#e08a3c", 0.5), loc=(0.07, -0.02, 0.0), rot=(0, 0, -25), bevel=0.001)


@spec("old_phone", rot=90)
def _():
    box(0.075, 0.15, 0.009, C("#2f3238", 0.3), bevel=0.006, segs=2)
    box(0.066, 0.13, 0.001, mat("screen", "#3c4a5c", 0.1), loc=(0, 0, 0.009))
    tube([(-0.02, -0.03, 0.0103), (0.01, 0.02, 0.0103), (0.025, 0.05, 0.0103)], 0.0006, C("#d9e4e8"))


@spec("trash_bag")
def _():
    b = C("#2f3238", 0.35)
    sphere(0.3, b, loc=(0, 0, 0.24), scale=(1.15, 1.05, 0.85), segs=14, rings=9)
    cyl(0.06, 0.12, b, loc=(0.0, 0.0, 0.43), r2=0.02, verts=8)
    sphere(0.035, b, loc=(0, 0, 0.55))


@spec("trash_pile")
def _():
    for i, (x, y, s, c) in enumerate(((-0.4, 0.1, 0.34, "#2f3238"), (0.25, -0.15, 0.3, "#3c5379"), (0.3, 0.4, 0.26, "#2f3238"), (-0.1, -0.45, 0.22, "#6d7a3e"))):
        sphere(s, C(c, 0.35), loc=(x, y, s * 0.75), scale=(1.15, 1.05, 0.85), segs=12, rings=8)
    box(0.42, 0.34, 0.3, C("#c49a62"), loc=(0.6, -0.4, 0), rot=(0, 0, 25), bevel=0.01)
    for i in range(8):
        cyl(0.033, 0.12, C(("#c8524a", "#4f86c6", "#e9e4da")[i % 3], 0.4, 0.4), loc=(R.uniform(-0.8, 0.8), R.uniform(-0.75, 0.75), 0.033),
            rot=(90, 0, R.uniform(0, 180)), verts=10, base=False)


@spec("clothes_pile")
def _():
    for i, (c, x, y, a) in enumerate((("#3c5379", -0.15, 0.05, 10), ("#c8524a", 0.18, -0.1, -20), ("#e8c255", 0.05, 0.15, 40), ("#7d8a4a", -0.2, -0.18, -5))):
        box(R.uniform(0.35, 0.45), R.uniform(0.3, 0.4), 0.05, C(c, 0.95), loc=(x, y, i * 0.035), rot=(R.uniform(-5, 5), R.uniform(-5, 5), a), bevel=0.02, segs=2)


@spec("shoes")
def _():
    for s in (-1, 1):
        x = s * 0.055
        box(0.09, 0.26, 0.03, C("#e9e4da", 0.8), loc=(x, 0, 0), rot=(0, 0, s * 4), bevel=0.012)
        box(0.085, 0.2, 0.07, C("#4f86c6", 0.7), loc=(x, 0.02, 0.025), rot=(0, 0, s * 4), bevel=0.03, segs=2)


# ---------- store and hallway ----------
@spec("price_strip", fit="exact")
def _():
    box(0.02, 1.0, 0.04, C("#e9e4da", 0.5), bevel=0.002)
    for i in range(5):
        box(0.003, 0.12, 0.028, C("#e8c255", 0.5), loc=(-0.011, -0.4 + i * 0.2, 0.006))


@spec("wet_floor_sign")
def _():
    y = C("#e8c255", 0.45)
    for s in (-1, 1):
        box(0.28, 0.02, 0.68, y, loc=(0, s * 0.11, 0), rot=(s * 9, 0, 0), bevel=0.01)
    box(0.12, 0.05, 0.03, y, loc=(0, 0, 0.66), bevel=0.01)
    box(0.18, 0.003, 0.12, C("#2f3238"), loc=(0, -0.125, 0.33), rot=(-9, 0, 0))
    text("WET", 0.05, C("#2f3238"), loc=(0, -0.13, 0.2), rot=(81, 0, 0))


@spec("mop_bucket")
def _():
    y = C("#e8c255", 0.45)
    box(0.5, 0.35, 0.32, y, loc=(0, 0, 0.06), bevel=0.04, segs=2)
    box(0.2, 0.36, 0.2, C("#d4ac43", 0.45), loc=(0.16, 0, 0.36), bevel=0.02)
    for x in (-0.2, 0.2):
        for yy in (-0.14, 0.14):
            wheel(x, yy, 0.03)
    tube([(-0.05, 0.05, 0.1), (-0.1, 0.08, 1.55)], 0.012, C("#4f86c6", 0.5))
    sphere(0.08, C("#e9e4da", 0.95), loc=(-0.05, 0.05, 0.3), scale=(1, 1, 1.5))


@spec("fire_extinguisher")
def _():
    lathe([(0, 0), (0.07, 0), (0.075, 0.02), (0.075, 0.36), (0.06, 0.41), (0.02, 0.43), (0, 0.43)], C("#c8524a", 0.35, 0.3), verts=18)
    box(0.04, 0.09, 0.03, C("#2f3238", 0.5), loc=(0, -0.02, 0.43), bevel=0.006)
    box(0.02, 0.1, 0.012, METAL(), loc=(0, -0.03, 0.47), rot=(-15, 0, 0), bevel=0.003)
    tube(bend_curve([(0, -0.05, 0.42), (0.0, -0.09, 0.35), (0.04, -0.085, 0.15)], 4), 0.01, C("#2f3238"))
    cyl(0.0755, 0.1, C("#e9e4da"), loc=(0, 0, 0.16), verts=18, bevel=0)


@spec("helmet_rack")
def _():
    wood, hook = C("#8a5d3b", 0.7), METAL("#9a9ea3")
    box(2.0, 0.08, 0.12, wood, loc=(0, 0.2, 1.6), bevel=0.01)
    for x in (-0.95, 0.95):
        box(0.08, 0.5, 1.9, wood, loc=(x, 0, 0), bevel=0.01)
    box(2.0, 0.5, 0.05, wood, loc=(0, 0, 0.35), bevel=0.01)
    for i in range(4):
        x = -0.65 + i * 0.43
        tube([(x, 0.2, 1.58), (x, 0.08, 1.52)], 0.012, hook)
        sphere(0.14, C(("#e8c255", "#c8524a", "#e9e4da", "#e8c255")[i], 0.4), loc=(x, 0.06, 1.35), scale=(1, 1.1, 0.8))
        box(0.42, 0.2, 0.7, C(("#3c5379", "#3c5379", "#c8524a", "#3c5379")[i], 0.8), loc=(x, 0.12, 0.42), bevel=0.04, segs=2)


@spec("hose_reel")
def _():
    red = C("#c8524a", 0.45, 0.3)
    box(0.8, 0.2, 0.95, red, loc=(0, 0.5, 0), bevel=0.02)
    cyl(0.34, 0.06, C("#a8432f", 0.45, 0.3), loc=(0, 0.35, 0.5), rot=(90, 0, 0), verts=24, base=False)
    for k in range(4):
        torus(0.26 - k * 0.04, 0.03, C("#e9e4da", 0.6), loc=(0, 0.27, 0.5), rot=(90, 0, 0), major=24, minor=6)
    tube(bend_curve([(0.26, 0.27, 0.5), (0.3, 0.0, 0.2), (0.1, -0.4, 0.03), (-0.2, -0.6, 0.03)], 4), 0.03, C("#e9e4da", 0.6))
    cyl(0.03, 0.12, METAL("#c98a4e"), loc=(-0.25, -0.62, 0.03), rot=(90, 0, 60), verts=10, base=False)


@spec("locker_row")
def _():
    for i in range(3):
        x = (i - 1) * 0.41
        box(0.4, 0.5, 1.9, C(("#4f86c6", "#4a78b0", "#4f86c6")[i], 0.5, 0.3), loc=(x, 0, 0), bevel=0.01)
        for k in range(4):
            box(0.2, 0.004, 0.015, C("#3c5379"), loc=(x, -0.252, 1.6 + k * 0.04))
        box(0.02, 0.02, 0.1, METAL(), loc=(x + 0.14, -0.26, 1.0), bevel=0.004)
    box(0.4, 0.04, 1.85, C("#4a78b0", 0.5, 0.3), loc=(0.62, -0.42, 0.02), rot=(0, 0, 70), bevel=0.01)


@spec("locker", fit="exact")
def _():
    for i in range(4):
        y = (i - 1.5) * 0.4
        box(0.5, 0.4, 1.9, C(("#4f86c6", "#4a78b0")[i % 2], 0.5, 0.3), loc=(0, y, 0), bevel=0.01)
        for k in range(4):
            box(0.004, 0.2, 0.015, C("#3c5379"), loc=(0.252, y, 1.6 + k * 0.04))
        box(0.02, 0.02, 0.1, METAL(), loc=(0.26, y - 0.14, 1.0), bevel=0.004)


@spec("rx_counter", fit="exact")
def _():
    box(4.0, 0.9, 0.95, C("#e9e4da", 0.6), bevel=0.02)
    box(4.04, 0.94, 0.05, C("#4fa3a0", 0.5), loc=(0, 0, 0.95), bevel=0.01)
    box(3.9, 0.02, 0.6, C("#4fa3a0", 0.6), loc=(0, -0.46, 0.15), bevel=0.005)
    for x in (-1.2, 0.0, 1.2):
        box(0.6, 0.4, 0.15, C("#e9e4da", 0.5), loc=(x, 0.1, 1.0), bevel=0.01)
    text("PHARMACY", 0.12, C("#f6f1e6"), loc=(0, -0.475, 0.5))


# ---------- house ----------
@spec("wall_clock")
def _():
    cyl(0.15, 0.04, C("#8a5d3b", 0.6), rot=(90, 0, 0), loc=(0, 0.0, 0.15), verts=24, base=False)
    cyl(0.13, 0.042, C("#efe8d6", 0.6), rot=(90, 0, 0), loc=(0, -0.001, 0.15), verts=24, base=False)
    box(0.008, 0.004, 0.09, C("#2f3238"), loc=(0, -0.023, 0.15))
    box(0.06, 0.004, 0.008, C("#2f3238"), loc=(0.03, -0.024, 0.15))
    for k in range(12):
        a = k / 12 * math.tau
        box(0.008, 0.003, 0.02 if k % 3 == 0 else 0.01, C("#2f3238"), loc=(0.11 * math.sin(a), -0.022, 0.15 + 0.11 * math.cos(a) - 0.005), rot=(0, -math.degrees(a), 0))


@spec("wall_frame")
def _():
    box(0.79, 0.03, 0.6, C("#8a5d3b", 0.6), bevel=0.006)
    box(0.67, 0.032, 0.48, C("#efe8d6", 0.8), loc=(0, -0.001, 0.06))
    box(0.6, 0.034, 0.25, C("#7fb0d8", 0.8), loc=(0, -0.002, 0.28))
    box(0.6, 0.034, 0.17, C("#6da35a", 0.8), loc=(0, -0.002, 0.1))
    for x, h in ((-0.15, 0.18), (0.05, 0.25), (0.2, 0.14)):  # mountains
        cyl(h * 0.75, 0.004, C("#7f8c99", 0.8), loc=(x, -0.017, 0.2 + h * 0.37), rot=(90, 0, 0), verts=3, base=False, bevel=0)


@spec("curtain", fit="exact")
def _():
    tube([(-0.9, 0, 1.6), (0.9, 0, 1.6)], 0.015, METAL("#8a5d3b"))
    for s in (-1, 1):
        for k in range(5):
            cyl(0.045, 1.55, C("#c8a35a" if k % 2 else "#b8924a", 0.95), loc=(s * (0.85 - k * 0.07), 0, 0.02), verts=8)


@spec("covered_body")
def _():
    # a white sheet over a still figure: no body parts show (art brief: no gore)
    sheet = C("#e9e4da", 0.95)
    sphere(0.14, sheet, loc=(0, 0.78, 0.13), scale=(1, 1.1, 0.85))
    box(0.5, 0.75, 0.24, sheet, loc=(0, 0.25, 0.0), bevel=0.1, segs=3)
    for s in (-1, 1):
        box(0.18, 0.85, 0.14, sheet, loc=(s * 0.11, -0.5, 0.0), bevel=0.06, segs=3)
    box(0.65, 1.93, 0.02, sheet, loc=(0, 0, 0), bevel=0.01)


# ---------- medical ----------
@spec("iv_stand")
def _():
    m = METAL()
    tube([(0, 0, 0.08), (0, 0, 1.95)], 0.012, m)
    for k in range(5):
        a = k / 5 * math.tau
        tube([(0, 0, 0.08), (0.25 * math.cos(a), 0.25 * math.sin(a), 0.04)], 0.012, m)
        wheel(0.25 * math.cos(a), 0.25 * math.sin(a), 0.03)
    tube([(-0.15, 0, 1.9), (0.15, 0, 1.9)], 0.008, m)
    box(0.12, 0.03, 0.18, mat("ivbag", "#d9ecf2", 0.2), loc=(0.15, 0, 1.68), bevel=0.012, segs=2)
    tube([(0.15, 0, 1.68), (0.12, 0, 1.2), (0.0, 0.0, 0.9)], 0.003, mat("ivline", "#d9ecf2", 0.2))


@spec("gurney")
def _():
    m = METAL()
    box(0.7, 1.9, 0.1, C("#4fa3a0", 0.6), loc=(0, 0, 0.75), bevel=0.03, segs=2)
    box(0.6, 0.35, 0.08, C("#e9e4da", 0.9), loc=(0, 0.72, 0.85), bevel=0.03, segs=2)
    box(0.72, 1.92, 0.04, m, loc=(0, 0, 0.71), bevel=0.01)
    for y in (-0.8, 0.8):
        tube([(-0.3, y, 0.1), (0.3, y, 0.7)], 0.014, m)
        tube([(0.3, y, 0.1), (-0.3, y, 0.7)], 0.014, m)
        for x in (-0.3, 0.3):
            wheel(x, y, 0.05)
    for s in (-1, 1):
        tube([(s * 0.38, -0.6, 0.75), (s * 0.38, -0.6, 0.95), (s * 0.38, 0.6, 0.95), (s * 0.38, 0.6, 0.75)], 0.01, m)


@spec("medical_cart")
def _():
    body = C("#e9e4da", 0.5)
    box(0.8, 0.5, 1.05, body, loc=(0, 0, 0.1), bevel=0.02)
    cols = ("#4f86c6", "#e8c255", "#6da35a", "#c8524a")
    for i in range(4):
        box(0.72, 0.01, 0.2, C(cols[i], 0.5), loc=(0, -0.255, 0.18 + i * 0.24), bevel=0.004)
        box(0.18, 0.02, 0.02, METAL(), loc=(0, -0.265, 0.27 + i * 0.24), bevel=0.004)
    box(0.84, 0.54, 0.04, C("#9a9ea3", 0.5), loc=(0, 0, 1.15), bevel=0.01)
    tube([(0.42, -0.2, 1.0), (0.48, -0.2, 1.0), (0.48, 0.2, 1.0), (0.42, 0.2, 1.0)], 0.012, METAL())
    for x in (-0.35, 0.35):
        for y in (-0.2, 0.2):
            wheel(x, y, 0.05)


@spec("wheelchair")
def _():
    m, seat = METAL(), C("#3c5379", 0.8)
    for s in (-1, 1):
        x = s * 0.3
        torus(0.28, 0.022, C("#2f3238", 0.8), loc=(x, 0.1, 0.3), rot=(0, 90, 0), major=24, minor=6)
        torus(0.24, 0.008, m, loc=(x + s * 0.03, 0.1, 0.3), rot=(0, 90, 0), major=20, minor=4)
        wheel(s * 0.22, -0.38, 0.06)
        tube([(s * 0.24, -0.38, 0.12), (s * 0.24, -0.25, 0.5), (s * 0.24, 0.25, 0.5), (s * 0.24, 0.3, 1.1)], 0.014, m)
        tube([(s * 0.24, -0.25, 0.5), (s * 0.22, -0.45, 0.15)], 0.012, m)
    box(0.48, 0.45, 0.04, seat, loc=(0, 0.0, 0.5), bevel=0.01)
    box(0.48, 0.04, 0.4, seat, loc=(0, 0.27, 0.6), rot=(-8, 0, 0), bevel=0.01)
    box(0.42, 0.12, 0.015, C("#2f3238"), loc=(0, -0.48, 0.14), bevel=0.004)


# ---------- warehouse ----------
@spec("pallet", fit="exact")
def _():
    w = C("#c49a62", 0.85)
    for x in (-0.55, 0.0, 0.55):
        box(0.1, 1.0, 0.09, w, loc=(x, 0, 0.0), bevel=0.006)
    for k in range(7):
        box(1.2, 0.11, 0.022, w, loc=(0, -0.44 + k * 0.147, 0.09), bevel=0.004)
    for y in (-0.44, 0.44):
        box(1.2, 0.11, 0.022, w, loc=(0, y, 0.0), bevel=0.004)


# ---------- home projects (built by the player) ----------
@spec("proj_wood_stove")
def _():
    iron = C("#3d3f44", 0.5, 0.6)
    box(0.9, 0.9, 0.03, C("#9a6a44", 0.8))
    for x in (-0.22, 0.22):
        for y in (-0.15, 0.15):
            box(0.05, 0.05, 0.12, iron, loc=(x, y, 0.03))
    box(0.55, 0.42, 0.5, iron, loc=(0, 0, 0.15), bevel=0.02, segs=2)
    box(0.3, 0.01, 0.24, mat("fireglass", "#e08a3c", 0.2, emit=1.5), loc=(0, -0.212, 0.28), bevel=0.004)
    cyl(0.08, 1.0, iron, loc=(0, 0.05, 0.64), verts=16)
    box(0.04, 0.03, 0.08, METAL(), loc=(0.2, -0.22, 0.3), bevel=0.005)


@spec("proj_insulate_living", fit="exact")
def _():
    foil = C("#c9ced4", 0.3, 0.7)
    for i in range(4):
        for k in range(2):
            box(0.74, 0.06, 1.0, foil, loc=(-1.11 + i * 0.74, 0, 0.05 + k * 1.02), bevel=0.004)
    for k in range(5):
        box(0.06, 0.065, 2.0, C("#b7bcc2", 0.5), loc=(-1.48 + k * 0.74, -0.001, 0.05))
    box(3.0, 0.065, 0.06, C("#b7bcc2", 0.5), loc=(0, -0.001, 1.04))
    box(3.0, 0.08, 0.08, C("#e8e2d4", 0.8), loc=(0, 0.0, 2.09))


@spec("proj_led_lights", fit="exact")
def _():
    ch = C("#b7bcc2", 0.35, 0.8)
    box(1.42, 0.08, 0.035, ch, loc=(0, 0.6, 0.0), bevel=0.004)
    box(1.36, 0.06, 0.01, mat("led", "#fff3d0", 0.2, emit=3.0), loc=(0, 0.6, 0.0))
    box(0.12, 0.05, 0.03, C("#2f3238"), loc=(0.68, -0.6, 0.0), bevel=0.004)
    tube([(0.7, 0.6, 0.02), (0.7, -0.6, 0.02)], 0.004, C("#2f3238"))


@spec("proj_filter_station")
def _():
    wood, white, blue = C("#b9875a", 0.8), C("#e9e4da", 0.5), C("#4f86c6", 0.5)
    box(0.6, 0.5, 0.5, wood, bevel=0.01)
    for z0 in (0.5, 0.92):
        lathe([(0, 0), (0.15, 0), (0.17, 0.4), (0, 0.4)], white, loc=(0, 0, z0), verts=20)
        torus(0.168, 0.01, blue, loc=(0, 0, z0 + 0.3), major=20, minor=4)
    cyl(0.175, 0.03, blue, loc=(0, 0, 1.32), verts=20, bevel=0.006)
    cyl(0.014, 0.06, METAL(), loc=(0, -0.18, 0.62), rot=(90, 0, 0), verts=10, base=False)


@spec("proj_sealed_store")
def _():
    tin = C("#9aa1a8", 0.4, 0.8)
    for i in range(3):
        x = (i - 1) * 0.33
        lathe([(0, 0), (0.14, 0), (0.15, 0.48), (0, 0.48)], tin, loc=(x, 0, 0), verts=18)
        cyl(0.16, 0.06, C("#7f878f", 0.4, 0.8), loc=(x, 0, 0.48), verts=18, bevel=0.01)
        for z in (0.15, 0.33):
            torus(0.147, 0.006, tin, loc=(x, 0, z), major=18, minor=4)
        cyl(0.03, 0.02, C("#2f3238"), loc=(x, 0, 0.54), verts=10)


@spec("proj_rocket_stove")
def _():
    tin = C("#9aa1a8", 0.45, 0.7)
    lathe([(0, 0), (0.2, 0), (0.2, 0.42), (0, 0.42)], tin, verts=18)
    cyl(0.07, 0.15, C("#3d3f44", 0.5, 0.6), loc=(0, 0, 0.42), verts=14)
    box(0.12, 0.3, 0.12, C("#3d3f44", 0.5, 0.6), loc=(0, -0.28, 0.04), bevel=0.01)
    for k in range(3):
        a = k / 3 * math.tau
        box(0.03, 0.16, 0.02, C("#3d3f44", 0.5, 0.6), loc=(0.08 * math.cos(a), 0.08 * math.sin(a), 0.57), rot=(0, 0, math.degrees(a) + 90))
    for i in range(4):
        box(0.3, 0.05, 0.05, C("#9a7a58", 0.8), loc=(0.32, -0.15 + (i % 2) * 0.08, i * 0.05), rot=(0, 0, 20 * i))


@spec("proj_rain_barrels")
def _():
    for x in (-0.36, 0.36):
        lathe([(0, 0), (0.28, 0), (0.31, 0.45), (0.28, 0.9), (0, 0.9)], C("#3d6fa8", 0.5), loc=(x, 0, 0.3), verts=20)
        cyl(0.012, 0.05, METAL("#c98a4e"), loc=(x, -0.33, 0.45), rot=(90, 0, 0), verts=8, base=False)
    for x in (-0.36, 0.36):
        box(0.5, 0.5, 0.3, C("#9a9ea3", 0.9), loc=(x, 0, 0), bevel=0.01)
    tube([(-0.36, 0.0, 1.2), (-0.36, 0.0, 1.55), (0.0, 0.25, 1.55)], 0.04, C("#e9e4da", 0.5))
    tube([(-0.1, 0.0, 1.05), (0.1, 0.0, 1.05)], 0.02, C("#2f3238"))


def battery_box(label):
    box(0.5, 0.17, 0.7, C("#e9e4da", 0.45), bevel=0.02, segs=2)
    box(0.42, 0.005, 0.08, mat("led", "#6da35a", 0.3, emit=1.0), loc=(0, -0.086, 0.55))
    text(label, 0.05, C("#3c5379"), loc=(0, -0.087, 0.35))
    tube([(0.18, 0.0, 0.7), (0.2, 0.0, 0.76), (0.25, 0.0, 0.77)], 0.012, C("#2f3238"))


@spec("proj_home_battery")
def _():
    battery_box("HOME")


@spec("proj_second_battery")
def _():
    battery_box("BANK 2")


@spec("proj_sick_room")
def _():
    # cot with a pillow and blanket, a bucket and a small table with supplies
    m = METAL()
    box(0.75, 1.9, 0.08, C("#6d7a3e", 0.8), loc=(0, 0, 0.42), bevel=0.02)
    legs_frame(0.7, 1.8, 0.42, 0.014, m)
    box(0.5, 0.3, 0.1, C("#e9e4da", 0.9), loc=(0, 0.72, 0.5), bevel=0.04, segs=2)
    box(0.77, 1.1, 0.06, C("#c8524a", 0.95), loc=(0, -0.3, 0.48), bevel=0.02, segs=2)
    cyl(0.13, 0.25, C("#4f86c6", 0.5), loc=(0.2, -1.0, 0), verts=14, bevel=0.01)



@spec("proj_sick_room")  # replaces the cot above: a cot inside a curtained pipe frame
def _():
    m = METAL("#e9e4da")
    w, d, h = 0.95, 0.86, 1.92
    for x in (-w / 2, w / 2):
        for y in (-d / 2, d / 2):
            tube([(x, y, 0), (x, y, h)], 0.014, m)
    for x in (-w / 2, w / 2):
        tube([(x, -d / 2, h), (x, d / 2, h)], 0.014, m)
    for y in (-d / 2, d / 2):
        tube([(-w / 2, y, h), (w / 2, y, h)], 0.014, m)
    cur = C("#e9e4da", 0.95)
    box(0.03, d * 0.95, h * 0.92, cur, loc=(-w / 2 + 0.02, 0, 0.08), bevel=0.01)
    box(w * 0.95, 0.03, h * 0.92, cur, loc=(0, d / 2 - 0.02, 0.08), bevel=0.01)
    box(w * 0.45, 0.03, h * 0.92, cur, loc=(-w * 0.25, -d / 2 + 0.02, 0.08), bevel=0.01)
    box(0.7, d * 0.8, 0.3, C("#6d7a3e", 0.8), loc=(0.08, 0, 0.0), bevel=0.02)
    box(0.7, d * 0.8, 0.06, C("#e9e4da", 0.9), loc=(0.08, 0, 0.3), bevel=0.02, segs=2)
    box(0.18, 0.3, 0.06, C("#e9e4da", 0.9), loc=(0.33, 0, 0.36), bevel=0.025, segs=2)
