# Build, fit and export review-board assets, then render a picture of each.
#   blender -b --factory-startup -P build.py -- [ids...|all|kenney|built] [--no-render]
import sys, os, json, traceback
sys.path.insert(0, os.path.dirname(__file__))
import bpy
import lib
from lib import reset, finalize, export, OUT, GROUP
from specs_kenney import SPECS as KS
try:
    from specs_built import SPECS as BS
    import specs_built2, specs_built3, specs_real, specs_real2  # noqa: F401  (they add to BS / replace KS entries)
except ImportError as e:
    print("IMPORT", e)
    from specs_built import SPECS as BS
import render
import surfaces
import bake

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
do_render = "--no-render" not in args
ids = [a for a in args if not a.startswith("--")]
ALL = {**KS, **BS}  # built specs (incl. the real-life pass) win where both exist
if not ids or ids == ["all"]:
    ids = list(ALL)
elif ids == ["kenney"]:
    ids = list(KS)
elif ids == ["built"]:
    ids = list(BS)

ITEM_TRIS = 2500  # the game's per-item triangle limit


def budget(o, limit=ITEM_TRIS - 50):
    """Collapse-decimate an item that is over the triangle limit, keeping UVs and materials."""
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if tris <= limit:
        return
    md = o.modifiers.new("budget", "DECIMATE"); md.decimate_type = "COLLAPSE"; md.ratio = limit / tris
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=md.name)
    print("BUDGET", o.name, tris, "->", sum(len(p.vertices) - 2 for p in o.data.polygons))


man_p = os.path.join(OUT, "manifest.json")
man = json.load(open(man_p)) if os.path.exists(man_p) else {}
fails = []
for aid in ids:
    if aid not in ALL:
        print("NOSPEC", aid); continue
    try:
        reset()
        lib._MATS.clear()
        fit, rot, src = ALL[aid]()
        o = finalize(aid, fit=fit, rot=rot)
        if GROUP.get(aid) == "items":
            budget(o)
        used = surfaces.apply(o, aid) if "--no-tex" not in args else {}
        dna = None
        if "--bake" in args and used:
            mn_, mx_ = lib.bbox([o]); dna, _ = bake.bake_asset(o, aid, GROUP.get(aid, "items"), used, max(mx_ - mn_))
        rec = export(o, aid)
        rec["surfaces"] = used
        if dna:
            rec["texture_dna"] = dna
        rec["source"] = src
        rec["licence"] = "CC0 1.0 (Kenney, www.kenney.nl)" if src.startswith("Kenney") else "project-owned (built in Blender, Kenney style)"
        man[aid] = rec
        if do_render:
            render.setup_scene()
            front = (1, 0, 0) if GROUP.get(aid) == "fixtures" else (0, -1, 0)
            render.shoot(o, os.path.join(OUT, "pictures", rec["file"][:-4] + ".png"), front)
            if "--views" in args:
                render.shoot_views(o, os.path.join(OUT, "views", rec["file"][:-4]), front)
        print("OK", aid, rec["size_m"], "old", rec["old_size_m"], "tris", rec["tris"])
    except Exception:
        traceback.print_exc(); fails.append(aid)
json.dump(dict(sorted(man.items())), open(man_p, "w"), indent=1)
with open(os.path.join(OUT, "last_run.txt"), "w") as f:
    for aid in ids:
        if aid in man and aid not in fails:
            f.write(os.path.join(OUT, "pictures", man[aid]["file"][:-4] + ".png") + "\n")
print("FAILS", fails)
