# Assets with no like Kenney model: built here from simple chamfered shapes in the Kenney style
# (low poly, flat warm colours, chunky silhouette, made-up labels only). Front faces -Y, Z up.
import math
from lib import text_wrap, box, cyl, sphere, torus, text, lathe, tube, bend_curve, M, mat

SPECS = {}


def spec(aid, fit="uniform", rot=0, note=""):
    def deco(fn):
        def run():
            fn()
            return fit, rot, "built in Blender (Kenney style)" + (": " + note if note else "")
        SPECS[aid] = run
        return fn
    return deco


def C(hexcol, rough=0.6, metal=0.0):
    return mat("c" + hexcol, hexcol, rough, metal)


# ---------- shared shapes ----------
def jug(w, d, h, body, cap, band=None, word=None):
    """Plastic jug with a handle and screw cap (bleach, water, fuel)."""
    box(w, d, h * 0.82, body, bevel=w * 0.12, segs=2)
    box(w * 0.92, d * 0.92, h * 0.06, body, loc=(0, 0, h * 0.82), bevel=w * 0.12, segs=2)
    cyl(w * 0.16, h * 0.06, body, loc=(w * 0.2, 0, h * 0.86))
    cyl(w * 0.2, h * 0.08, cap, loc=(w * 0.2, 0, h * 0.92), verts=20)
    tube(bend_curve([(-w * 0.38, 0, h * 0.84), (-w * 0.34, 0, h * 0.98), (-w * 0.05, 0, h * 0.98), (0.02 * w, 0, h * 0.84)], 4), w * 0.07, body)
    if band:
        box(w * 0.86, 0.004, h * 0.42, band, loc=(0, -d / 2 - 0.001, h * 0.2), bevel=0.002)
    if word:
        text(word, w * 0.2, C("#f6f1e6"), loc=(0, -d / 2 - 0.004, h * 0.43))


def pill_bottle(r, h, body, cap, band, word=None):
    cyl(r, h * 0.8, body, verts=24, bevel=r * 0.15)
    cyl(r * 1.05, h * 0.2, cap, loc=(0, 0, h * 0.8), verts=24, bevel=r * 0.15)
    cyl(r * 1.01, h * 0.42, band, loc=(0, 0, h * 0.18), verts=24, bevel=0)
    if word:
        text_wrap(word, r * 0.5, C("#2f3238"), r * 1.01, h * 0.39)


def carton(w, d, h, body, front, word=None, word_col="#f6f1e6", top=None):
    box(w, d, h, body, bevel=min(w, d) * 0.08)
    box(w * 0.86, 0.003, h * 0.5, front, loc=(0, -d / 2 - 0.001, h * 0.25), bevel=0.0015)
    if top:
        box(w * 0.98, d * 0.98, h * 0.1, top, loc=(0, 0, h * 0.9), bevel=min(w, d) * 0.08)
    if word:
        text(word, w * 0.16, C(word_col), loc=(0, -d / 2 - 0.003, h * 0.5))


def bag(w, d, h, body, band, word=None):
    """Chip/snack style pouch: puffy body with crimped top and bottom seams."""
    b = box(w, d, h * 0.86, body, loc=(0, 0, h * 0.07), bevel=d * 0.45, segs=3)
    box(w, d * 0.25, h * 0.07, body, loc=(0, 0, h * 0.93), bevel=0.002)
    box(w, d * 0.25, h * 0.07, body, bevel=0.002)
    box(w * 0.7, 0.004, h * 0.3, band, loc=(0, -d / 2 + 0.002, h * 0.35), bevel=0.002)
    if word:
        text(word, w * 0.15, C("#f6f1e6"), loc=(0, -d / 2 - 0.002, h * 0.5))


def book(w, d, h, cover, word=None, stand=True):
    """Hardback book. stand=True: upright, spine to the left, cover facing -Y."""
    if stand:
        box(w, d, h, C("#efe8d6"), bevel=0.002)
        box(w, 0.004, h, cover, loc=(0, -d / 2, 0), bevel=0.001)
        box(w, 0.004, h, cover, loc=(0, d / 2, 0), bevel=0.001)
        box(0.006, d + 0.008, h, cover, loc=(-w / 2, 0, 0), bevel=0.002)
        if word:
            text(word, w * 0.14, C("#f6f1e6"), loc=(0, -d / 2 - 0.004, h * 0.62))
    else:  # lying flat, cover up
        box(w, h, d, C("#efe8d6"), bevel=0.002)
        box(w, h, 0.004, cover, loc=(0, 0, 0))
        box(w, h, 0.004, cover, loc=(0, 0, d - 0.004))
        box(0.006, h, d, cover, loc=(-w / 2, 0, 0), bevel=0.002)
        if word:
            text(word, w * 0.14, C("#f6f1e6"), loc=(0, h * 0.1, d + 0.0005), rot=(0, 0, 0))


# ---------- food ----------
@spec("energy_bar")
def _():
    box(0.18, 0.05, 0.03, C("#d9893a"), bevel=0.012, segs=2)
    for s in (-1, 1):
        box(0.012, 0.05, 0.026, C("#c27630"), loc=(s * 0.093, 0, 0.002), bevel=0.002)
    box(0.09, 0.002, 0.018, C("#6a3f22"), loc=(0, -0.026, 0.006), bevel=0.001)
    text("TRAIL", 0.011, C("#f6f1e6"), loc=(0, -0.0275, 0.015))


@spec("instant_noodles")
def _():
    lathe([(0.0, 0.0), (0.042, 0.0), (0.055, 0.095), (0.0, 0.095)], C("#efe2c8"), verts=20)
    cyl(0.0565, 0.006, C("#c8524a"), loc=(0, 0, 0.095), verts=20)
    cyl(0.0505, 0.03, C("#c8524a"), loc=(0, 0, 0.035), verts=20, bevel=0)
    text_wrap("NOODLE", 0.012, C("#f6f1e6"), 0.0505, 0.05)


@spec("oatmeal")
def _():
    cyl(0.068, 0.18, C("#cfae7e"), verts=20, bevel=0.004)
    cyl(0.069, 0.016, C("#c8524a"), loc=(0, 0, 0.18), verts=20)
    cyl(0.0685, 0.07, C("#e9e4da"), loc=(0, 0, 0.06), verts=20, bevel=0)
    text_wrap("OATS", 0.026, C("#7f5638"), 0.0685, 0.095)


@spec("dry_food")
def _():
    carton(0.17, 0.07, 0.25, C("#e8c255"), C("#c8524a"), word="RICE", top=C("#d4ac43"))


@spec("formula")
def _():
    carton(0.13, 0.05, 0.217, C("#e9e4da"), C("#7fb0d8"), word="BABY", top=C("#7fb0d8"))


@spec("chips")
def _():
    bag(0.2, 0.07, 0.3, C("#e8c255"), C("#c8524a"), word="CHIPS")


@spec("snacks")
def _():
    bag(0.19, 0.06, 0.21, C("#8a6bb0"), C("#e8c255"), word="SNACK")


@spec("jerky")
def _():
    # pouch lying flat
    box(0.14, 0.2, 0.025, C("#7f5638"), bevel=0.01, segs=2)
    box(0.14, 0.02, 0.012, C("#6a4630"), loc=(0, 0.09, 0.006), bevel=0.002)
    box(0.09, 0.08, 0.002, C("#e8c255"), loc=(0, -0.02, 0.025))
    text("JERKY", 0.016, C("#7f5638"), loc=(0, -0.02, 0.0275), rot=(0, 0, 0))


@spec("dog_food")
def _():
    bag(0.42, 0.15, 0.62, C("#c8524a"), C("#e8c255"))
    # paw print icon
    m = C("#7f5638")
    cyl(0.04, 0.004, m, loc=(0, -0.076, 0.3), rot=(90, 0, 0), verts=20)
    for x, z in ((-0.05, 0.36), (-0.018, 0.385), (0.018, 0.385), (0.05, 0.36)):
        cyl(0.014, 0.004, m, loc=(x, -0.076, z), rot=(90, 0, 0), verts=16)
    text("WOOF", 0.05, C("#f6f1e6"), loc=(0, -0.078, 0.48))


@spec("water_bottle")
def _():
    lathe([(0, 0), (0.07, 0), (0.078, 0.02), (0.078, 0.2), (0.06, 0.24), (0.03, 0.265), (0.03, 0.28), (0, 0.28)],
          mat("bottle", "#9fc8e6", 0.15), verts=20)
    cyl(0.032, 0.022, C("#4f86c6"), loc=(0, 0, 0.268), verts=20)
    cyl(0.0785, 0.07, C("#4f86c6"), loc=(0, 0, 0.09), verts=20, bevel=0)
    text_wrap("SPRING", 0.02, C("#f6f1e6"), 0.0785, 0.125)



@spec("seeds")
def _():
    # three seed packets fanned out, lying flat
    for i, (c, a) in enumerate((("#6da35a", -12), ("#e8c255", 4), ("#c8524a", 18))):
        x = (i - 1) * 0.05
        box(0.09, 0.13, 0.004, C("#efe8d6"), loc=(x, 0, i * 0.004), rot=(0, 0, a), bevel=0.001)
        box(0.07, 0.07, 0.002, C(c), loc=(x, -0.01, i * 0.004 + 0.004), rot=(0, 0, a))


# ---------- medicine ----------
@spec("bleach")
def _():
    jug(0.16, 0.1, 0.3, C("#ece8de", 0.45), C("#4f86c6"), band=C("#4f86c6"), word="BLEACH")


@spec("antibiotics")
def _():
    pill_bottle(0.024, 0.1, mat("amber", "#c97a2c", 0.3), C("#ece8de"), C("#ece8de"), word="Rx")


@spec("pain_pills")
def _():
    pill_bottle(0.03, 0.12, C("#ece8de", 0.4), C("#c8524a"), C("#c8524a"), word="PAIN")


@spec("vitamins")
def _():
    pill_bottle(0.04, 0.14, C("#e8a23c", 0.4), C("#ece8de"), C("#6da35a"), word="VIT")


@spec("water_tablets")
def _():
    pill_bottle(0.019, 0.08, C("#ece8de", 0.4), C("#4f86c6"), C("#4f86c6"))


@spec("ibuprofen")
def _():
    carton(0.12, 0.05, 0.12, C("#ece8de"), C("#e08a3c"), word="IBU", word_col="#ffffff")


@spec("bandages")
def _():
    carton(0.18, 0.13, 0.14, C("#e9e4da"), C("#4fa3a0"), word="BANDAGE")


@spec("ors")
def _():
    carton(0.18, 0.13, 0.13, C("#e9e4da"), C("#4f86c6"), word="ORS")


@spec("saline")
def _():
    # IV saline bag lying flat with a port at one end
    box(0.15, 0.25, 0.025, mat("saline", "#d9ecf2", 0.2), bevel=0.012, segs=3)
    box(0.15, 0.02, 0.006, C("#c9d6db"), loc=(0, 0.13, 0.009), bevel=0.002)
    cyl(0.008, 0.04, C("#ece8de"), loc=(0, -0.13, 0.012), rot=(90, 0, 0), verts=8)
    box(0.09, 0.1, 0.002, C("#4f86c6"), loc=(0, 0.0, 0.025))
    text("SALINE", 0.016, C("#f6f1e6"), loc=(0, 0.0, 0.0275), rot=(0, 0, 0))


@spec("first_aid", rot=(-90, 0, 0))
def _():
    # hard case, no red cross (art brief): green with a white plus-free stripe and a handle
    box(0.28, 0.1, 0.22, C("#4f9a6a"), bevel=0.02, segs=2)
    box(0.282, 0.102, 0.012, C("#3c7d54"), loc=(0, 0, 0.105), bevel=0.003)
    for s in (-1, 1):
        box(0.03, 0.012, 0.03, C("#e9e4da"), loc=(s * 0.08, -0.055, 0.1), bevel=0.004)
    tube(bend_curve([(-0.06, 0, 0.22), (-0.05, 0, 0.255), (0.05, 0, 0.255), (0.06, 0, 0.22)], 4), 0.009, C("#2f3238"))
    box(0.12, 0.004, 0.05, C("#e9e4da"), loc=(0, -0.051, 0.05), bevel=0.002)
    text("FIRST AID", 0.016, C("#3c7d54"), loc=(0, -0.054, 0.075))


@spec("flea_spray")
def _():
    cyl(0.032, 0.18, C("#6da35a", 0.35, 0.3), verts=24, bevel=0.006)
    cyl(0.026, 0.03, C("#e9e4da"), loc=(0, 0, 0.18), verts=20)
    box(0.014, 0.02, 0.02, C("#e9e4da"), loc=(0, -0.012, 0.21), bevel=0.003)
    cyl(0.0325, 0.07, C("#e8c255"), loc=(0, 0, 0.05), verts=24, bevel=0)


# ---------- hygiene / home ----------
@spec("toilet_paper")
def _():
    # 6-pack in plastic wrap: 3 x 2 rolls standing
    for i in range(3):
        for j in range(2):
            x, y = (i - 1) * 0.115, (j - 0.5) * 0.11
            cyl(0.055, 0.12, C("#f1ece2"), loc=(x, y, 0), verts=16, bevel=0.006)
            cyl(0.018, 0.122, C("#c49a62"), loc=(x, y, 0), verts=16, bevel=0)
    box(0.35, 0.004, 0.06, C("#4f86c6"), loc=(0, -0.112, 0.03), bevel=0.001)
    text("SOFT", 0.03, C("#f6f1e6"), loc=(0, -0.116, 0.06))


@spec("soap")
def _():
    # two bars in paper wrap
    for x, c in ((-0.058, "#e39aa8"), (0.058, "#7fb0d8")):
        box(0.1, 0.07, 0.035, C(c), loc=(x, 0, 0), bevel=0.012, segs=2)
        box(0.06, 0.002, 0.016, C("#f6f1e6"), loc=(x, -0.036, 0.01))


@spec("toothpaste")
def _():
    # tube lying on its side in a box
    box(0.28, 0.05, 0.05, C("#e9e4da"), bevel=0.006)
    box(0.18, 0.003, 0.03, C("#4f86c6"), loc=(-0.02, -0.026, 0.01), bevel=0.001)
    box(0.04, 0.003, 0.03, C("#c8524a"), loc=(0.1, -0.026, 0.01), bevel=0.001)
    text("MINT", 0.018, C("#f6f1e6"), loc=(-0.02, -0.0285, 0.025))


@spec("trash_bags")
def _():
    carton(0.25, 0.12, 0.15, C("#e8c255"), C("#2f3238"), word="HEAVY BAGS")
    box(0.1, 0.004, 0.02, C("#2f3238"), loc=(0, 0, 0.15), bevel=0.001)


@spec("matches")
def _():
    # big kitchen match box lying flat, tray pushed out a little
    box(0.15, 0.2, 0.026, C("#c8524a"), loc=(0, 0.01, 0), bevel=0.003)
    box(0.13, 0.04, 0.022, C("#cfae7e"), loc=(0, -0.1, 0.002), bevel=0.002)
    for k in range(5):
        box(0.004, 0.035, 0.004, C("#e8c255"), loc=(-0.05 + k * 0.025, -0.1, 0.018))
        sphere(0.004, C("#a8432f"), loc=(-0.05 + k * 0.025, -0.12, 0.02))
    box(0.15, 0.2, 0.002, C("#6a3f22"), loc=(0, 0.01, 0.026))
    text("STRIKE", 0.02, C("#e8c255"), loc=(0, 0.03, 0.0285), rot=(0, 0, 0))


@spec("lighter", rot=(-90, 0, 0))
def _():
    box(0.024, 0.012, 0.065, C("#e08a3c", 0.35), bevel=0.004, segs=2)
    box(0.022, 0.012, 0.018, C("#b7bcc2", 0.3, 0.8), loc=(0, 0, 0.065), bevel=0.002)
    cyl(0.005, 0.01, C("#4a4f57"), loc=(0.004, 0, 0.074), rot=(0, 90, 0), verts=8)



@spec("duct_tape")
def _():
    lathe([(0.025, 0), (0.065, 0), (0.065, 0.048), (0.025, 0.048), (0.025, 0)], C("#9a9ea3", 0.5, 0.2), verts=24)
    lathe([(0.023, 0), (0.026, 0), (0.026, 0.048), (0.023, 0.048), (0.023, 0)], C("#cfae7e"), verts=16)


@spec("batteries")
def _():
    # blister card lying flat with 4 AA cells
    box(0.12, 0.17, 0.004, C("#e8c255"), bevel=0.001)
    box(0.12, 0.05, 0.003, C("#2f3238"), loc=(0, 0.06, 0.004))
    for i in range(4):
        x = (i - 1.5) * 0.024
        cyl(0.0075, 0.05, C("#2f3238", 0.4, 0.4), loc=(x, -0.05, 0.012), rot=(90, 0, 0), verts=16)
        cyl(0.0076, 0.02, C("#d9893a", 0.4, 0.4), loc=(x, -0.03, 0.012), rot=(90, 0, 0), verts=16, bevel=0)
    text("POWER", 0.018, C("#e8c255"), loc=(0, 0.06, 0.0075), rot=(0, 0, 0))


@spec("flashlight")
def _():
    # lying along X
    cyl(0.022, 0.15, C("#3c5379", 0.45, 0.4), loc=(-0.07, 0, 0.026), rot=(0, 90, 0), verts=20, base=False)
    cyl(0.03, 0.05, C("#2f3238", 0.45, 0.4), loc=(0.03, 0, 0.03), rot=(0, 90, 0), verts=20, r2=0.022, base=False)
    cyl(0.031, 0.012, C("#2f3238"), loc=(0.06, 0, 0.03), rot=(0, 90, 0), verts=20, base=False)
    cyl(0.026, 0.004, mat("lens", "#f3e7a8", 0.1, emit=0.5), loc=(0.067, 0, 0.03), rot=(0, 90, 0), verts=20, base=False)
    box(0.02, 0.01, 0.008, C("#e08a3c"), loc=(-0.05, 0, 0.046), bevel=0.002)


@spec("propane_1lb")
def _():
    lathe([(0, 0), (0.05, 0), (0.058, 0.01), (0.058, 0.18), (0.045, 0.205), (0.015, 0.215), (0, 0.215)],
          C("#4f86c6", 0.4, 0.5), verts=20)
    cyl(0.012, 0.025, C("#b7bcc2", 0.3, 0.9), loc=(0, 0, 0.212), verts=16)
    cyl(0.0585, 0.06, C("#e9e4da"), loc=(0, 0, 0.07), verts=20, bevel=0)
    text_wrap("CAMP GAS", 0.013, C("#3c5379"), 0.0585, 0.1)


@spec("gas_can")
def _():
    box(0.24, 0.12, 0.24, C("#c8524a", 0.45), bevel=0.025, segs=2)
    box(0.2, 0.1, 0.02, C("#a8432f"), loc=(0, 0, 0.24), bevel=0.008)
    tube(bend_curve([(-0.09, 0, 0.25), (-0.07, 0, 0.3), (0.03, 0, 0.3), (0.05, 0, 0.25)], 4), 0.013, C("#a8432f"))
    cyl(0.018, 0.03, C("#2f3238"), loc=(0.085, 0, 0.255), verts=16)
    tube([(0.085, 0, 0.27), (0.11, 0, 0.3), (0.125, 0, 0.31)], 0.008, C("#2f3238"))
    box(0.14, 0.003, 0.08, C("#e8c255"), loc=(0, -0.062, 0.08), bevel=0.001)
    text("FUEL", 0.03, C("#2f3238"), loc=(0, -0.064, 0.12))


# ---------- books ----------
@spec("book_cooking", fit="exact")
def _():
    book(0.15, 0.03, 0.22, C("#c8524a"), word="COOK")


@spec("book_survival", fit="exact")
def _():
    book(0.15, 0.03, 0.22, C("#6d7a3e"), word="WILD")


@spec("book_first_aid", fit="exact")
def _():
    book(0.18, 0.03, 0.24, C("#4f86c6"), word="CARE", stand=False)


@spec("book_repair", fit="exact")
def _():
    book(0.15, 0.03, 0.22, C("#e08a3c"), word="FIX IT", stand=False)


@spec("comfort")
def _():
    # a paperback and a deck of cards lying flat
    book(0.14, 0.025, 0.21, C("#8a6bb0"), word="NOVEL", stand=False)
    box(0.06, 0.088, 0.018, C("#c8524a"), loc=(0.05, -0.13, 0), rot=(0, 0, 15), bevel=0.003)
    box(0.05, 0.075, 0.002, C("#efe8d6"), loc=(0.05, -0.13, 0.018), rot=(0, 0, 15))


@spec("kids_toy")
def _():
    # small teddy bear sitting
    fur, dark = C("#b9875a", 0.85), C("#7f5638", 0.85)
    sphere(0.1, fur, loc=(0, 0, 0.1), scale=(1, 0.85, 1.05))
    sphere(0.075, fur, loc=(0, 0, 0.255))
    for s in (-1, 1):
        sphere(0.028, fur, loc=(s * 0.055, 0.0, 0.32))
        sphere(0.04, fur, loc=(s * 0.1, -0.02, 0.13), scale=(0.8, 0.8, 1.3))
        sphere(0.045, fur, loc=(s * 0.06, -0.07, 0.035), scale=(0.9, 1.3, 0.8))
        sphere(0.008, C("#2f3238", 0.3), loc=(s * 0.026, -0.068, 0.27))
    sphere(0.03, C("#e0bd8a", 0.8), loc=(0, -0.065, 0.24), scale=(1, 0.8, 0.8))
    sphere(0.009, C("#2f3238", 0.3), loc=(0, -0.09, 0.248))
    sphere(0.05, C("#e0bd8a", 0.8), loc=(0, -0.07, 0.11), scale=(1, 0.4, 1.1))
