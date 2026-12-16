"""Make stylized tiling textures that CC0 libraries do not have.

    python -I tools/textures/procedural.py OUT_ROOT [--size 1024] [--seed 3]

Writes OUT_ROOT/<key>/<Id>/<Id>_Color.jpg, _NormalGL.jpg, _Roughness.jpg. One tile = 1 m x 1 m.
- roof_comp/CompShingle_LL: asphalt 3-tab shingles (12.7 cm rows, 33 cm tabs), gray.
- siding_lap_vinyl/VinylLap_LL: lap siding, 11.1 cm rows, near white, so the shader can
  multiply a paint color.
- garage_door/GarageDoor_LL: 4 raised-panel rows, near white (tint in the shader). 1 tile = 1 door.
- door_wood/DoorPanel_LL: 6-panel door face, painted (tint). 1 tile = 1 door.
Flat colors and soft steps keep the warm cartoon look (art/art-direction-brief.md).
"""
import os, sys, random
import numpy as np
from PIL import Image, ImageFilter


def arg(name, default):
    a = sys.argv
    return type(default)(a[a.index(name) + 1]) if name in a else default


def normal_from_height(h, strength=4.0):
    """OpenGL normal map (green up) from a 0..1 height array that tiles."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8))


def save(root, key, aid, color, height, rough, strength=4.0):
    d = os.path.join(root, key, aid)
    os.makedirs(d, exist_ok=True)
    Image.fromarray(np.clip(color, 0, 255).astype(np.uint8)).save(f'{d}/{aid}_Color.jpg', quality=92)
    normal_from_height(height, strength).save(f'{d}/{aid}_NormalGL.jpg', quality=92)
    Image.fromarray((np.clip(rough, 0, 1) * 255).astype(np.uint8)).save(f'{d}/{aid}_Roughness.jpg', quality=92)
    print('wrote', key, aid)


def soft_noise(n, rnd, scale):
    a = np.array([[rnd.random() for _ in range(n // scale)] for _ in range(n // scale)], np.float32)
    im = Image.fromarray((a * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(scale / 3))).astype(np.float32) / 255


def comp_shingle(n, rnd):
    rows, tabs = 8, 3
    rh, tw = n // rows, n // tabs
    y, x = np.mgrid[0:n, 0:n]
    row = y // rh
    off = (row % 2) * (tw // 2)
    tab = ((x + off) % n) // tw
    tone = np.zeros((n, n), np.float32)
    for r in range(rows):
        for t in range(tabs):
            tone[(row == r) & (tab == t)] = rnd.uniform(-.06, .06)
    v = (y % rh) / rh  # 0 top of row, 1 bottom edge
    slot = ((x + off) % tw) < max(2, n // 256)  # gap between tabs
    height = .3 + .7 * v
    height[slot] = .1
    height = np.asarray(Image.fromarray((height * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))) / 255.
    base = np.array([88, 90, 94], np.float32)  # weathered charcoal gray
    shade = 1 + tone + .10 * (v - .5) + .05 * (soft_noise(n, rnd, 32) - .5)
    shade[slot] *= .55
    color = base[None, None, :] * shade[..., None]
    rough = .85 + .1 * tone
    return color, height, rough


def vinyl_lap(n, rnd):
    rows = 9
    rh = n // rows
    y = np.mgrid[0:n, 0:n][0]
    v = (y % rh) / rh
    height = v ** .8  # thin at the top, thick at the bottom lip
    height = np.asarray(Image.fromarray((height * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))) / 255.
    shade = .93 + .05 * v + .02 * (soft_noise(n, rnd, 64) - .5)
    shade[(y % rh) > rh - max(2, n // 200)] *= .78  # shadow line under each lap
    color = np.array([236, 233, 226], np.float32)[None, None, :] * shade[..., None]
    rough = np.full((n, n), .55, np.float32)
    return color, height, rough


def panels(n, rnd, rects, base, rough_v):
    """Raised panels on a flat slab. rects: list of (x0, y0, x1, y1) in 0..1."""
    h = np.full((n, n), .5, np.float32)
    for x0, y0, x1, y1 in rects:
        a, b, c, d = (int(v * n) for v in (x0, y0, x1, y1))
        h[b:d, a:c] = .3  # recessed groove
        m = max(3, n // 60)
        h[b + m:d - m, a + m:c - m] = .65  # raised field
    h = np.asarray(Image.fromarray((h * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.5))) / 255.
    shade = .9 + .2 * (h - .5) + .02 * (soft_noise(n, rnd, 64) - .5)
    color = np.array(base, np.float32)[None, None, :] * shade[..., None]
    return color, h, np.full((n, n), rough_v, np.float32)


def garage_door(n, rnd):
    rects = []
    for r in range(4):
        for c in range(4):
            rects.append((.03 + c * .2375, .03 + r * .2425, .03 + (c + 1) * .2375 - .02, .03 + (r + 1) * .2425 - .02))
    return panels(n, rnd, rects, (232, 230, 224), .5)


def door_six(n, rnd):
    rects = [(.12, .06, .46, .30), (.54, .06, .88, .30), (.12, .36, .46, .62), (.54, .36, .88, .62),
             (.12, .68, .46, .94), (.54, .68, .88, .94)]
    return panels(n, rnd, rects, (236, 232, 224), .6)


def main():
    root, n = sys.argv[1], arg('--size', 1024)
    rnd = random.Random(arg('--seed', 3))
    save(root, 'roof_comp', 'CompShingle_LL', *comp_shingle(n, rnd), strength=6)
    save(root, 'siding_lap_vinyl', 'VinylLap_LL', *vinyl_lap(n, rnd), strength=5)
    save(root, 'garage_door', 'GarageDoor_LL', *garage_door(n, rnd), strength=4)
    save(root, 'door_wood', 'DoorPanel_LL', *door_six(n, rnd), strength=4)


if __name__ == '__main__':
    main()
