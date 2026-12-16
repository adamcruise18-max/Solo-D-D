"""Make stylized (*_toon) copies of CC0 photo texture sets.

    python -I tools/textures/toonify.py SRC_DIR OUT_DIR [--colors 12] [--blur 2] [--sat 1.15] [--normal 0.5]

SRC_DIR holds one unzipped ambientCG set (<Id>_1K-JPG_Color.jpg, _NormalGL.jpg, ...).
Writes the same file names to OUT_DIR. Rules (design/textures-plan.md, "Style rule"):
- Color: median filter removes fine grain, then a small palette (posterize), then more
  saturation and a little warmth. The result reads as painted, not photographed.
- NormalGL: blend toward flat (0.5, 0.5, 1.0) by --normal (0.5 = half strength).
- Roughness, AO, Displacement: median filter only.
"""
import os, sys
from PIL import Image, ImageEnhance, ImageFilter
import numpy as np


def arg(name, default):
    a = sys.argv
    return type(default)(a[a.index(name) + 1]) if name in a else default


def toon_color(im, colors, blur, sat):
    im = im.convert('RGB')
    if blur:
        im = im.filter(ImageFilter.MedianFilter(blur * 2 + 1))
        im = im.filter(ImageFilter.GaussianBlur(blur * .5))
    im = im.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    im = im.filter(ImageFilter.GaussianBlur(0.6))  # soften the band edges
    im = ImageEnhance.Color(im).enhance(sat)
    a = np.asarray(im).astype(np.float32)
    a[..., 0] *= 1.04  # warm: a little more red, a little less blue
    a[..., 2] *= 0.96
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def toon_normal(im, k, blur):
    im = im.convert('RGB')
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(im).astype(np.float32) / 255.0
    flat = np.array([0.5, 0.5, 1.0], np.float32)
    a = flat + (a - flat) * k
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))


def main():
    src, out = sys.argv[1], sys.argv[2]
    colors, blur = arg('--colors', 12), arg('--blur', 2)
    sat, nk = arg('--sat', 1.15), arg('--normal', 0.5)
    os.makedirs(out, exist_ok=True)
    for f in sorted(os.listdir(src)):
        if not f.lower().endswith(('.jpg', '.png')):
            continue
        im = Image.open(os.path.join(src, f))
        low = f.lower()
        if '_color' in low:
            im = toon_color(im, colors, blur, sat)
        elif '_normalgl' in low:
            im = toon_normal(im, nk, blur)
        elif '_normaldx' in low:
            continue  # GL only (Blender uses OpenGL normals)
        elif im.mode in ('L', 'RGB') and blur:
            im = im.filter(ImageFilter.MedianFilter(blur * 2 + 1))
        im.save(os.path.join(out, f), quality=90)
        print('wrote', f)


if __name__ == '__main__':
    main()
