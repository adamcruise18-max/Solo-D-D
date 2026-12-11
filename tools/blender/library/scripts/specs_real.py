# Real-life pass (Adam, 2026-12-11): assets rebuilt where the model was not the real object
# (wrong product, wrong count or wrong shape). Loaded last, so these replace earlier specs.
import math
from lib import box, cyl, sphere, torus, text, text_wrap, lathe, tube, bend_curve, mat, kenney
from specs_built import spec, C, SPECS, pill_bottle, carton, jug
import specs_kenney

KS = specs_kenney.SPECS
for k in ("metal_bin", "knife", "radio", "scrap_wood"):  # replaced by real-life builds below
    KS.pop(k, None)


def kspec(aid, pack, model, fit, rot=0):
    def f():
        kenney(pack, model)
        return fit, rot, f"Kenney {pack}: {model}"
    KS[aid] = f


kspec("traffic_cone", "city-kit-roads", "construction-cone", "exact")
kspec("bookshelf", "furniture-kit", "bookcaseOpen", "exact")
kspec("peanut_butter", "food-kit", "peanut-butter", "exact")


def PET(c="#bfe0ea"):
    return mat("pet" + c, c, 0.12)


# ---------- food ----------
@spec("soda")
def _():
    # 2 L bottle: petaloid base, straight body with label, shoulder, neck, cap
    lathe([(0, 0.006), (0.03, 0), (0.05, 0.01), (0.055, 0.03), (0.055, 0.2), (0.05, 0.24), (0.03, 0.285),
           (0.015, 0.305), (0.015, 0.315), (0, 0.315)], PET("#8fc79a"), verts=32)
    cyl(0.0555, 0.1, C("#c8524a", 0.5), loc=(0, 0, 0.08), verts=32, bevel=0)
    cyl(0.0165, 0.02, C("#c8524a", 0.5), loc=(0, 0, 0.31), verts=20)
    torus(0.017, 0.003, PET("#8fc79a"), loc=(0, 0, 0.303), major=16, minor=6)
    text_wrap("FIZZ", 0.034, C("#f6f1e6"), 0.0555, 0.13)


@spec("water_bottle")
def _():
    # 1 gal jug: square body with rounded corners, grip handle on top, cap off-centre
    w = PET("#d6ecf2")
    box(0.15, 0.15, 0.21, w, bevel=0.03, segs=3)
    box(0.13, 0.13, 0.03, w, loc=(0, 0, 0.21), bevel=0.025, segs=3)
    cyl(0.02, 0.025, w, loc=(0.035, 0.035, 0.235))
    cyl(0.022, 0.016, C("#4f86c6", 0.5), loc=(0.035, 0.035, 0.256))
    tube(bend_curve([(-0.055, -0.045, 0.225), (-0.05, -0.02, 0.268), (-0.02, 0.01, 0.268), (0.0, 0.03, 0.235)], 4), 0.012, w)
    box(0.14, 0.003, 0.07, C("#4f86c6", 0.5), loc=(0, -0.0755, 0.08), bevel=0.001)
    text("SPRING", 0.022, C("#f6f1e6"), loc=(0, -0.078, 0.115))


@spec("formula")
def _():
    # liquid nutrition pouch standing on its gusset, spout and cap at the top corner
    p = C("#e9e4da", 0.35)
    box(0.13, 0.05, 0.19, p, bevel=0.02, segs=3)
    box(0.13, 0.012, 0.025, p, loc=(0, 0, 0.19), bevel=0.004)
    cyl(0.012, 0.015, C("#e9e4da"), loc=(0.035, 0, 0.205))
    cyl(0.016, 0.018, C("#4f86c6", 0.5), loc=(0.035, 0, 0.215))
    box(0.1, 0.003, 0.08, C("#7fb0d8", 0.5), loc=(0, -0.026, 0.05), bevel=0.001)
    text("NUTRI", 0.02, C("#f6f1e6"), loc=(0, -0.028, 0.085))


@spec("dry_food")
def _():
    # flat-bottom rice bag, top folded over once
    b = C("#efe2c8", 0.6)
    box(0.15, 0.065, 0.2, b, bevel=0.02, segs=3)
    box(0.15, 0.03, 0.04, b, loc=(0, 0.01, 0.2), rot=(-15, 0, 0), bevel=0.008)
    box(0.12, 0.003, 0.09, C("#6da35a", 0.5), loc=(0, -0.0335, 0.05), bevel=0.001)
    text("RICE", 0.03, C("#f6f1e6"), loc=(0, -0.036, 0.09))
    for k in range(3):  # grain dots in the window
        sphere(0.004, C("#f6f1e6", 0.6), loc=(-0.02 + k * 0.02, -0.035, 0.155))


@spec("snacks")
def _():
    carton(0.2, 0.06, 0.24, C("#d9893a"), C("#e8c255"), word="CRACKERS", word_col="#7f5638", top=C("#c27630"))
    for k in range(3):
        box(0.035, 0.004, 0.035, C("#e8b45a", 0.7), loc=(-0.05 + k * 0.05, -0.032, 0.05), rot=(0, 45, 0), bevel=0.003)


# ---------- medicine and hygiene ----------
@spec("ibuprofen")
def _():
    pill_bottle(0.0275, 0.11, C("#ece8de", 0.4), C("#e08a3c"), C("#e08a3c"), word="IBU")


@spec("toilet_paper")
def _():
    lathe([(0.02, 0), (0.055, 0), (0.055, 0.1), (0.02, 0.1), (0.02, 0)], C("#f1ece2", 0.9), verts=32)
    lathe([(0.018, 0), (0.021, 0), (0.021, 0.1), (0.018, 0.1), (0.018, 0)], C("#c49a62"), verts=20)
    box(0.04, 0.002, 0.098, C("#f1ece2", 0.9), loc=(0.02, -0.056, 0.001), rot=(0, 0, 20))


@spec("soap")
def _():
    box(0.09, 0.06, 0.03, C("#e39aa8", 0.5), bevel=0.012, segs=3)
    text("SOAP", 0.016, C("#c9768a"), loc=(0, 0, 0.0305), rot=(0, 0, 0), depth=0.0008)


@spec("toothpaste")
def _():
    # tube lying flat: round at the cap end, crimped flat at the far end
    body = C("#e9e4da", 0.4)
    cyl(0.017, 0.11, body, loc=(-0.04, 0, 0.017), rot=(0, 90, 0), base=False, verts=24)
    box(0.07, 0.045, 0.012, body, loc=(0.045, 0, 0.011), bevel=0.005)
    box(0.012, 0.045, 0.004, body, loc=(0.084, 0, 0.015), bevel=0.001)
    cyl(0.012, 0.02, C("#4f86c6", 0.5), loc=(-0.105, 0, 0.017), rot=(0, 90, 0), base=False, verts=16)
    cyl(0.0172, 0.05, C("#4f86c6", 0.5), loc=(-0.04, 0, 0.017), rot=(0, 90, 0), base=False, verts=24, bevel=0)


@spec("seeds")
def _():
    box(0.085, 0.13, 0.004, C("#efe8d6", 0.8), bevel=0.001)
    box(0.07, 0.07, 0.001, C("#c8524a", 0.6), loc=(0, 0.015, 0.004))
    cyl(0.015, 0.0006, C("#c8524a", 0.5), loc=(0, 0.015, 0.005), verts=20, bevel=0)
    box(0.004, 0.02, 0.001, C("#6da35a", 0.6), loc=(0, 0.04, 0.006))
    text("TOMATO", 0.011, C("#3d6a4a"), loc=(0, -0.04, 0.0045), rot=(0, 0, 0), depth=0.0005)


# ---------- tools and gear ----------
@spec("broken_radio")
def _():
    # bedside clock radio: wedge body, dark display (cracked), speaker grille, snooze bar on top
    box(0.25, 0.12, 0.085, C("#3d3f44", 0.5), bevel=0.02, segs=3)
    box(0.12, 0.004, 0.045, C("#1f2124", 0.2), loc=(-0.045, -0.06, 0.02), bevel=0.002)
    for k, x in enumerate((-0.085, -0.06, -0.025, 0.0)):
        box(0.016, 0.002, 0.026, mat("clockled", "#c8524a", 0.3, emit=0.3 if k != 2 else 0.0), loc=(x, -0.0625, 0.03))
    tube([(-0.09, -0.063, 0.06), (-0.04, -0.063, 0.035), (0.0, -0.063, 0.05)], 0.0012, C("#d9e4e8", 0.2))
    for k in range(5):
        box(0.07, 0.002, 0.004, C("#2a2c30"), loc=(0.07, -0.061, 0.02 + k * 0.01))
    box(0.1, 0.03, 0.01, C("#55595f", 0.5), loc=(-0.03, 0.0, 0.085), bevel=0.004)
    tube(bend_curve([(0.12, 0.05, 0.04), (0.18, 0.08, 0.0), (0.24, 0.05, 0.004)], 4), 0.003, C("#2f3238"))


@spec("knife")
def _():
    # folding knife, blade open, lying flat
    steel = C("#c9ced4", 0.25, 0.9)
    box(0.11, 0.028, 0.014, C("#7f5638", 0.6), loc=(-0.045, 0, 0), bevel=0.006, segs=3)
    for x in (-0.085, -0.005):
        cyl(0.005, 0.016, steel, loc=(x, 0, 0), verts=12)
    box(0.09, 0.022, 0.004, steel, loc=(0.055, 0.002, 0.005), bevel=0.0015)
    cyl(0.011, 0.004, steel, loc=(0.1, 0.002, 0.005), verts=3, rot=(0, 0, 0))
    box(0.08, 0.002, 0.004, C("#e9eef2", 0.2, 0.9), loc=(0.055, -0.009, 0.005))


@spec("radio")
def _():
    # emergency hand-crank radio: rounded body, speaker, dial, solar panel, crank and antenna
    body = C("#e08a3c", 0.5)
    box(0.16, 0.06, 0.12, body, bevel=0.02, segs=3)
    box(0.15, 0.065, 0.025, C("#3d3f44", 0.5), loc=(0, 0, 0.0), bevel=0.01)
    cyl(0.035, 0.004, C("#2f3238", 0.8), loc=(-0.035, -0.032, 0.065), rot=(90, 0, 0), base=False, verts=24)
    box(0.05, 0.004, 0.025, mat("dial", "#e9d9a0", 0.3), loc=(0.042, -0.032, 0.07), bevel=0.002)
    cyl(0.01, 0.01, C("#3d3f44"), loc=(0.042, -0.035, 0.045), rot=(90, 0, 0), base=False, verts=16)
    box(0.1, 0.04, 0.003, mat("solar", "#2c3e5c", 0.2), loc=(0, 0, 0.12))
    cyl(0.012, 0.01, C("#3d3f44"), loc=(0.085, 0, 0.06), rot=(0, 90, 0), base=False, verts=16)
    box(0.006, 0.01, 0.05, C("#3d3f44"), loc=(0.09, 0.0, 0.035), bevel=0.002)
    cyl(0.007, 0.02, C("#2f3238"), loc=(0.09, -0.012, 0.035), rot=(90, 0, 0), base=False, verts=12)
    tube([(-0.07, 0.02, 0.12), (-0.07, 0.02, 0.15)], 0.004, C("#b7bcc2", 0.3, 0.9))


@spec("scrap_wood")
def _():
    # two 2x4 offcuts and a plywood piece
    pine, ply = C("#d8b27e", 0.85), C("#c9a46c", 0.85)
    box(0.95, 0.42, 0.018, ply, loc=(0.0, 0.0, 0.0), rot=(0, 0, 3), bevel=0.003)
    for y, a in ((-0.12, -6), (0.1, 8)):
        box(1.0, 0.089, 0.038, pine, loc=(0.02, y, 0.018), rot=(0, 0, a), bevel=0.004)
    box(0.6, 0.089, 0.038, pine, loc=(-0.1, 0.0, 0.056), rot=(0, 0, 20), bevel=0.004)


@spec("metal_bin")
def _():
    # 20 gal galvanized can: ribbed body, side handles, domed lid with handle
    zinc = C("#a9b0b7", 0.4, 0.85)
    lathe([(0, 0), (0.21, 0), (0.215, 0.01), (0.24, 0.6), (0.245, 0.6), (0, 0.6)], zinc, verts=36)
    for z in (0.1, 0.3, 0.5):
        torus(0.215 + z * 0.042, 0.006, zinc, loc=(0, 0, z), major=36, minor=6)
    for s in (-1, 1):
        tube(bend_curve([(s * 0.235, -0.06, 0.5), (s * 0.27, -0.04, 0.47), (s * 0.27, 0.04, 0.47), (s * 0.235, 0.06, 0.5)], 3), 0.007, zinc)
    lathe([(0, 0.64), (0.13, 0.63), (0.25, 0.6), (0.25, 0.585), (0, 0.585)], C("#b7bec5", 0.4, 0.85), verts=36)
    tube(bend_curve([(-0.06, 0, 0.635), (-0.05, 0, 0.67), (0.05, 0, 0.67), (0.06, 0, 0.635)], 3), 0.008, zinc)


@spec("plastic_sheet")
def _():
    lay = mat("film", "#d4e6ec", 0.2)
    cyl(0.075, 0.6, lay, loc=(0, 0, 0.075), rot=(0, 90, 0), base=False, verts=32, bevel=0.01)
    cyl(0.025, 0.62, C("#c49a62"), loc=(0, 0, 0.075), rot=(0, 90, 0), base=False, verts=16)
    box(0.25, 0.003, 0.08, C("#2f3238", 0.5), loc=(0, -0.076, 0.035))
    text("6 MIL", 0.03, C("#f6f1e6"), loc=(0, -0.079, 0.075))


@spec("arrows")
def _():
    for i in range(6):
        y = (i - 2.5) * 0.013
        tube([(-0.36, y, 0.006), (0.33, y, 0.006)], 0.0035, C("#3d3f44", 0.4))
        cyl(0.006, 0.03, C("#9a9ea3", 0.3, 0.8), loc=(0.35, y, 0.006), rot=(0, 90, 0), r2=0.0, base=False, verts=8)
        for s in (-1, 1):
            box(0.06, 0.0015, 0.012, C(("#c8524a", "#e8c255")[i % 2]), loc=(-0.32, y, 0.006 + s * 0.005), bevel=0)
        cyl(0.004, 0.012, C("#e9e4da"), loc=(-0.365, y, 0.006), rot=(0, 90, 0), base=False, verts=8)


def refit(aid, fit):
    """Keep the model, but fit it to the real-life box exactly (proportions were off)."""
    for d in (SPECS, KS):
        if aid in d:
            f0 = d[aid]
            def f(f0=f0):
                _, rot, src = f0()
                return fit, rot, src
            d[aid] = f
            return


for _aid in ("oatmeal", "canned_food", "ors", "shopping_cart", "register"):
    refit(_aid, "exact")
