# Assets that use a Kenney (CC0) model, alone or as a small group of Kenney parts.
# Each spec returns (fit, rot, source) after placing objects in the scene; see lib.finalize.
from lib import kenney, bbox, recolor

FU, FO, MS, RD, NA, GY = "furniture-kit", "food-kit", "mini-shop_2.1", "city-kit-roads", "nature-kit", "graveyard-kit_5.0"
SPECS = {}


def one(aid, pack, model, fit="uniform", rot=None, mrot=0):
    def f():
        kenney(pack, model, rot=mrot)
        return fit, rot, f"Kenney {pack}: {model}"
    SPECS[aid] = f


def spec(aid):
    def deco(fn):
        SPECS[aid] = fn
        return fn
    return deco


# ---- items ----
one("radio", FU, "radio")
one("old_toaster", FU, "toaster")
one("desk_lamp", FU, "lampSquareTable")
one("wooden_chair", FU, "chair")
one("metal_bin", FU, "trashcan")
one("knife", FO, "cooking-knife")
one("peanut_butter", FO, "peanut-butter")
one("soda", FO, "soda-can")
one("sports_drink", FO, "soda-bottle")
one("waxed_cheese", FO, "cheese")
one("canned_food", FO, "can")
one("canned_fruit", FO, "can", fit="exact")
one("firewood", NA, "log_stack")
one("candles", GY, "candle-multiple")
one("scrap_wood", GY, "debris-wood")


@spec("cooking_pot")
def _():
    kenney(FO, "pot")
    return "uniform", 0, "Kenney food-kit: pot"


# ---- props ----
one("basket", MS, "shopping-basket")
one("shopping_cart", MS, "shopping-cart")
one("register", MS, "cash-register")
one("traffic_cone", RD, "construction-cone")
one("rug", FU, "rugRectangle", fit="exact")
one("tv", FU, "televisionModern")
one("lamp", FU, "lampRoundTable")
one("office_chair", FU, "chairDesk")
@spec("potted_plant_dead")
def _():
    o = kenney(FU, "pottedPlant")
    recolor(o, "plant", "#8a6a3e")  # dried brown leaves
    return "height", 0, "Kenney furniture-kit: pottedPlant (leaves recoloured dead brown)"
one("cardboard_box", FU, "cardboardBoxClosed")
one("proj_med_cabinet", FU, "bathroomCabinet")


@spec("bookshelf")
def _():
    kenney(FU, "bookcaseOpen")
    return "uniform", 0, "Kenney furniture-kit: bookcaseOpen"


@spec("chair")  # a knocked-over chair lying on its back
def _():
    o = kenney(FU, "chairCushion")
    import math
    o.rotation_euler.x = math.radians(-90)
    return "uniform", 90, "Kenney furniture-kit: chairCushion (tipped over)"


@spec("dish_stack")
def _():
    for i in range(5):
        kenney(FO, "plate", loc=(0.01 * (i % 2), 0.008 * (i % 3), i * 0.012), rot=i * 17)
    return "uniform", 0, "Kenney food-kit: plate x5"


@spec("box_stack")
def _():
    s = 1.0
    kenney(FU, "cardboardBoxClosed", loc=(-0.2, 0, 0))
    kenney(FU, "cardboardBoxClosed", loc=(0.2, 0.02, 0), rot=8)
    kenney(FU, "cardboardBoxOpen", loc=(0.0, 0.0, 0.18), rot=-6)
    return "uniform", 0, "Kenney furniture-kit: cardboard boxes"


@spec("kitchen_counter_items")
def _():
    kenney(FU, "kitchenCoffeeMachine", loc=(-0.2, 0, 0))
    kenney(FU, "toaster", loc=(0.05, 0, 0))
    kenney(FU, "kitchenBlender", loc=(0.27, 0, 0))
    return "uniform", 0, "Kenney furniture-kit: coffee machine, toaster, blender"


# ---- fixtures (front faces +X in the game; lib.finalize turns them 90 deg) ----
one("bed", FU, "bedDouble", fit="exact")
one("bench", FU, "bench", fit="exact")
one("cabinet", FU, "kitchenCabinet", fit="exact")
one("counter", FU, "kitchenBar", fit="exact")
one("desk", FU, "desk", fit="exact")
one("dresser", FU, "cabinetBedDrawerTable", fit="exact")
one("fridge", FU, "kitchenFridgeLarge", fit="exact")
one("sofa", FU, "loungeSofa", fit="exact")
one("table", FU, "table", fit="exact")
one("tub", FU, "bathtub", fit="exact")
one("rack", MS, "shelf-boxes", fit="exact")
one("toilet", FU, "toilet")
one("sink", FU, "kitchenSink", fit="exact")  # vanity: cabinet with a basin in the top
one("washer", FU, "washer", fit="exact")
one("dryer", FU, "dryer", fit="exact")
one("dining_chair", FU, "chair")


@spec("coolers")
def _():
    a = kenney(MS, "freezers-standing")
    mn, mx = bbox([a]); w = mx.x - mn.x
    n = max(1, round(6.0 / 2.1 * (mx.z - mn.z) / w))  # enough doors to fill a 6 m wall
    for i in range(1, n):
        kenney(MS, "freezers-standing", loc=(i * w, 0, 0))
    return "exact", 0, f"Kenney mini-shop: freezers-standing x{n}"


@spec("checkout")
def _():
    bar = kenney(FU, "kitchenBar")
    mn, mx = bbox([bar])
    reg = kenney(MS, "cash-register", rot=180, scale=0.6)
    rmn, rmx = bbox([reg])
    reg.location = (mn.x + (rmx.x - rmn.x) / 2 + 0.02, 0, mx.z)
    return "exact", 90, "Kenney furniture-kit kitchenBar + mini-shop cash-register"
