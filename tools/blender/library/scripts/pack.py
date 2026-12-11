import zipfile, os
ROOT = r"C:\Users\adamc\OneDrive\Documents\Claude Blender\asset_library"
z = zipfile.ZipFile(os.path.join(ROOT, "library-assets-glb-v2.zip"), "w", zipfile.ZIP_DEFLATED)
for g in ("items", "props", "fixtures"):
    for f in sorted(os.listdir(os.path.join(ROOT, "out", g))):
        z.write(os.path.join(ROOT, "out", g, f), f"{g}/{f}")
z.write(os.path.join(ROOT, "out", "manifest.json"), "manifest.json")
z.write(os.path.join(ROOT, "kenney", "furniture-kit", "License.txt"), "KENNEY-LICENSE.txt")
z.close()
