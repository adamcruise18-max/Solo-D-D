# Unpack every Kenney zip's GLB models into asset_library/kenney/<pack>/ and list them.
import zipfile, glob, os, sys
ROOT = r"C:\Users\adamc\OneDrive\Documents\Claude Blender"
out = os.path.join(ROOT, "asset_library", "kenney")
lines = []
for z in sorted(glob.glob(os.path.join(ROOT, "Claude assets", "*.zip"))):
    pack = os.path.basename(z)[7:-4]
    zf = zipfile.ZipFile(z)
    names = [n for n in zf.namelist() if n.lower().endswith(".glb")]
    # prefer the main Models/GLB format folder; skip duplicates
    seen = set()
    d = os.path.join(out, pack); os.makedirs(d, exist_ok=True)
    for n in names:
        b = os.path.basename(n)
        if b in seen: continue
        seen.add(b)
        with open(os.path.join(d, b), "wb") as f: f.write(zf.read(n))
    # GLBs reference Textures/colormap.png next to them: copy the GLB folder's textures
    glb_dirs = {os.path.dirname(n) for n in names}
    for n in zf.namelist():
        if n.lower().endswith(".png") and os.path.dirname(os.path.dirname(n)) in glb_dirs and \
                os.path.basename(os.path.dirname(n)).lower() == "textures":
            td = os.path.join(d, "Textures"); os.makedirs(td, exist_ok=True)
            with open(os.path.join(td, os.path.basename(n)), "wb") as f: f.write(zf.read(n))
    for n in zf.namelist():
        if os.path.basename(n).lower() in ("license.txt",):
            with open(os.path.join(d, "License.txt"), "wb") as f: f.write(zf.read(n))
    lines.append(f"== {pack} ({len(seen)})\n" + " ".join(sorted(s[:-4] for s in seen)))
open(os.path.join(out, "index.txt"), "w").write("\n".join(lines))
print("\n".join(lines))
