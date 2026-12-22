# Photo surface maps (Adam 2026-12-21: "more realistic textures").
# Turns CC0 ambientCG 1K sets into the maps the texture pass uses, in place of texgen.py's
# hand-made patterns:
#   textures/<surface>_c.exr  detail: photo brightness / its mean (linear multiplier, keeps our colors)
#   textures/<surface>_n.png  normal (OpenGL, as delivered)
#   textures/<surface>_r.exr  roughness variation around 0.5 (photo roughness minus its mean)
#   textures/photo_index.json grain direction, tile size and source of each surface
#   blender -b --factory-startup -P photo.py
import os, json, zipfile, glob
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.dirname(HERE)
TEX = os.path.join(LIB, "textures")
ACG = os.path.join(os.path.dirname(LIB), "textures", "ambientcg")
EXTRACT = os.path.join(LIB, "photo")

# surface: (ambientCG asset id, tile size in m, detail contrast, normal strength)
PHOTO = {
    "wood": ("Wood026", 0.6, 1.0, 1.0),
    "metal": ("Metal009", 0.5, 1.0, 0.8),
    "paint_metal": ("Metal027", 0.8, 1.0, 0.6),
    "plastic": ("Plastic018B", 0.5, 0.8, 0.5),
    "rubber": ("Rubber001", 0.4, 1.0, 0.8),
    "cardboard": ("Cardboard004", 0.6, 1.0, 0.8),
    "paper": ("Paper001", 0.4, 1.0, 0.6),
    "fabric": ("Fabric036", 0.25, 1.0, 1.0),
    "nylon": ("Fabric048", 0.3, 1.0, 0.8),
    "knit": ("Fabric085", 0.25, 1.0, 1.0),
    "leather": ("Leather037", 0.35, 1.0, 1.0),
    "plush": ("Fabric084", 0.3, 1.0, 1.0),
    "carpet": ("Carpet001", 0.6, 1.0, 1.0),
    "rope": ("Rope001", 0.15, 1.0, 1.0),
    "foam": ("Styrofoam004", 0.4, 1.0, 0.8),
    "ceramic": ("Porcelain001", 0.5, 1.0, 0.5),
    "concrete": ("Concrete046", 1.5, 1.0, 1.0),
    "bark": ("Bark014", 0.35, 1.4, 1.6),
    "rust": ("Rust009", 1.0, 1.0, 1.0),
}


# sets already on the PC (bought for buildings) used until the object sets arrive
ALT = {"wood": ("PaintedWood005", 0.6, 0.4, 0.6)}
# remove large blotches (chipped paint, stains) and keep the fine grain: light furniture
# turned into camouflage without this
FLATTEN = {"wood", "paint_metal", "plastic", "paper", "cardboard"}


def highpass(a, frac=1 / 24):
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    sigma = w * frac
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2))
    low = np.real(np.fft.ifft2(np.fft.fft2(a) * g))
    return a / np.maximum(low, 1e-3)


def find_zip(asset):
    hits = glob.glob(os.path.join(ACG, "**", f"{asset}_1K-JPG.zip"), recursive=True)
    return hits[0] if hits else None


def extract(asset):
    z = find_zip(asset)
    if z is None:
        return None
    d = os.path.join(EXTRACT, asset)
    if not os.path.isdir(d):
        os.makedirs(d)
        with zipfile.ZipFile(z) as f:
            for n in f.namelist():
                if n.lower().endswith((".jpg", ".png")):
                    f.extract(n, d)
    return d


def load(path, srgb):
    im = bpy.data.images.load(path, check_existing=False)
    im.colorspace_settings.name = "sRGB" if srgb else "Non-Color"
    w, h = im.size
    px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, im.channels)
    bpy.data.images.remove(im)
    return px


def save(name, arr, kind):
    h, w = arr.shape[:2]
    exr = kind == "exr"
    im = bpy.data.images.new(name, w, h, alpha=False, float_buffer=exr)
    im.colorspace_settings.name = "Non-Color"
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = arr if arr.ndim == 3 else arr[..., None]
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw = os.path.join(TEX, name + (".exr" if exr else ".png"))
    im.file_format = "OPEN_EXR" if exr else "PNG"
    im.save()


def grain(lum):
    """'u' when the pattern runs along x (left-right), 'v' when it runs along y, None when even."""
    gx = np.abs(np.diff(lum, axis=1)).mean()
    gy = np.abs(np.diff(lum, axis=0)).mean()
    if gx > gy * 1.3:
        return "v"   # brightness changes most across x: lines run along y
    if gy > gx * 1.3:
        return "u"
    return None


def main():
    os.makedirs(TEX, exist_ok=True)
    index = {}
    for surf, (asset, tile, contrast, nstr) in PHOTO.items():
        d = extract(asset)
        if d is None and surf in ALT:
            asset, tile, contrast, nstr = ALT[surf]
            d = extract(asset)
        if d is None:
            print("MISSING", surf, asset)
            continue
        f = {k: (glob.glob(os.path.join(d, f"*_{k}.*")) or [None])[0] for k in ("Color", "NormalGL", "Roughness")}
        col = load(f["Color"], True)[..., :3]
        lum = col @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        g0 = grain(lum)
        # box_uv puts the long axis of an asset on U: turn the photo so its grain runs along U too
        turn = g0 == "v"
        if turn:
            lum = lum.T
        det = lum / max(float(lum.mean()), 1e-4)
        if surf in FLATTEN:
            det = highpass(det)
        det = np.clip(1 + (det - 1) * contrast, 0.25, 2.0)
        save(f"{surf}_c", det, "exr")
        if f["NormalGL"]:
            n = load(f["NormalGL"], False)[..., :3]
            if turn:
                n = n.transpose(1, 0, 2)[..., [1, 0, 2]]
            save(f"{surf}_n", n, "png")
        if f["Roughness"]:
            r = load(f["Roughness"], False)[..., 0]
            if turn:
                r = r.T
            save(f"{surf}_r", np.clip(r - float(r.mean()) + 0.5, 0, 1), "exr")
        index[surf] = dict(asset=asset, source=f"https://ambientcg.com/view?id={asset}", licence="CC0 1.0",
                           tile_m=tile, normal_strength=nstr, grain="u" if g0 else None, turned=turn,
                           detail_range=[round(float(det.min()), 2), round(float(det.max()), 2)])
        print("PHOTO", surf, asset, index[surf]["grain"])
    json.dump(index, open(os.path.join(TEX, "photo_index.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
