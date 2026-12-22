"""Make stylized tiling textures that CC0 libraries do not have.

    python -I tools/textures/procedural.py OUT_ROOT [--size 1024] [--seed 3]

Writes OUT_ROOT/<key>/<Id>/<Id>_Color.jpg, _NormalGL.jpg, _Roughness.jpg. One tile = 1 m x 1 m.
- roof_comp/CompShingle_LL: asphalt 3-tab shingles (12.5 cm rows, 33 cm tabs), gray.
- siding_lap_vinyl/VinylLap_LL: lap siding, 11.1 cm rows, near white, so the shader can
  multiply a paint color.
- garage_door/GarageDoor_LL: 4 raised-panel rows, near white (tint in the shader). 1 tile = 1 door.
- door_wood/DoorPanel_LL: 6-panel door face, painted (tint). 1 tile = 1 door.
- stone_veneer/StoneVeneer_LL: dry-stack ledgestone (courses 5-15 cm), grey, tan and brown.
- roof_shake/CedarShake_LL: hand-split cedar shakes, 25 cm rows, weathered silver-brown.
- needles/PineNeedles_LL: fallen Douglas-fir needles and twigs on dark duff (under conifers).
Default look is realistic PBR (Adam, 2026-12-16): granules, grain and small colour changes.
The same files go to photo/ and toon/ (toon is the same set, smoothed by toonify.py).
"""
import math, os, sys, random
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


def blur_wrap(a, sigma):
    """Gaussian blur done in the frequency domain, so it wraps and the tile stays seamless."""
    a = np.asarray(a, np.float32)
    if not sigma:
        return a
    fy = np.fft.fftfreq(a.shape[0])[:, None]
    fx = np.fft.fftfreq(a.shape[1])[None, :]
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g)).astype(np.float32)


def soft_noise(n, rnd, scale):
    """Smooth noise in 0..1 with blobs about `scale` px wide. Seamless."""
    a = np.random.RandomState(rnd.randrange(1 << 30)).rand(n, n)
    a = blur_wrap(a, scale / 2)
    return np.clip((a - a.mean()) / (a.std() + 1e-6) * .2 + .5, 0, 1)


def speckle(n, seed, sigma=0.0):
    """Pixel noise (granules, grain), seamless."""
    a = np.random.RandomState(seed).rand(n, n).astype(np.float32)
    if sigma:
        a = blur_wrap(a, sigma)
        a = (a - a.mean()) / (a.std() + 1e-6) * .29 + .5
    return a


def comp_shingle(n, rnd):
    """3-tab shingles: 8 rows per metre (12.5 cm exposure), 3 tabs per metre (33 cm)."""
    rows, tabs = 8, 3
    y, x = np.mgrid[0:n, 0:n]
    rowf = y * rows / n
    row = rowf.astype(int)
    v = rowf - row  # 0 top of row, 1 bottom edge
    colf = ((x + (row % 2) * n / (2 * tabs)) % n) * tabs / n
    tab = colf.astype(int) % tabs
    tone = np.zeros((n, n), np.float32)
    for r in range(rows):
        for t in range(tabs):
            tone[(row == r) & (tab == t)] = rnd.uniform(-.06, .06)
    slot = (colf - colf.astype(int)) < max(2, n // 256) * tabs / n  # gap between tabs
    height = .3 + .7 * v
    height[slot] = .1
    height = blur_wrap(height, 1.5)
    base = np.array([88, 90, 94], np.float32)  # weathered charcoal gray
    shade = 1 + tone + .10 * (v - .5) + .05 * (soft_noise(n, rnd, 32) - .5)
    shade[slot] *= .55
    shade[v < .06] *= .72  # shadow under the tab edge above
    g = speckle(n, rnd.randrange(1 << 30), .6)
    shade = shade * (.78 + .44 * g)  # mineral granules
    light = speckle(n, rnd.randrange(1 << 30)) > .985  # a few light granules
    color = base[None, None, :] * shade[..., None]
    color[light] = color[light] * .5 + 90
    height = height * .85 + .15 * g
    rough = .82 + .1 * tone + .08 * (g - .5)
    return color, height, rough


def vinyl_lap(n, rnd):
    """Lap siding: 9 laps per metre (11.1 cm), spread over all n rows."""
    rows = 9
    y = np.mgrid[0:n, 0:n][0]
    rowf = y * rows / n
    v = rowf - rowf.astype(int)
    height = blur_wrap(v ** .8, 1.2)  # thin at the top, thick at the bottom lip
    shade = .93 + .05 * v + .02 * (soft_noise(n, rnd, 64) - .5)
    shade[v > 1 - max(2, n // 200) * rows / n] *= .78  # shadow line under each lap
    grain = speckle(n, rnd.randrange(1 << 30), 1.0)
    grain = np.tile(grain.mean(axis=0, keepdims=True), (n, 1)) * .6 + grain * .4  # grain runs along the lap
    grain = (grain - grain.mean()) / (grain.std() + 1e-6) * .29 + .5
    shade = shade * (.97 + .06 * grain)  # embossed wood-grain look of vinyl
    color = np.array([236, 233, 226], np.float32)[None, None, :] * shade[..., None]
    height = height * .92 + .08 * grain
    rough = .5 + .1 * grain
    return color, height, rough


def panels(n, rnd, rects, base, rough_v):
    """Raised panels on a flat slab. rects: list of (x0, y0, x1, y1) in 0..1."""
    h = np.full((n, n), .5, np.float32)
    for x0, y0, x1, y1 in rects:
        a, b, c, d = (int(v * n) for v in (x0, y0, x1, y1))
        h[b:d, a:c] = .3  # recessed groove
        m = max(3, n // 60)
        h[b + m:d - m, a + m:c - m] = .65  # raised field
    h = blur_wrap(h, 2.5)
    peel = speckle(n, rnd.randrange(1 << 30), 1.5)  # orange-peel paint
    shade = .9 + .2 * (h - .5) + .03 * (soft_noise(n, rnd, 64) - .5) + .03 * (peel - .5)
    color = np.array(base, np.float32)[None, None, :] * shade[..., None]
    return color, h * .95 + .05 * peel, rough_v + .08 * (peel - .5)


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


def _edges(n, rnd, lo, hi):
    """Cut 0..n into pieces of lo..hi of n (random), adding up to n exactly. Returns the cuts."""
    ws = []
    while sum(ws) < n:
        ws.append(rnd.uniform(lo, hi) * n)
    k = n / sum(ws)
    return np.round(np.cumsum([0.0] + ws) * k).astype(int)


def _row_pieces(n, rnd, lo, hi):
    """Pieces along one wrapped row: index of the piece and px to its side edges, per column."""
    cuts = _edges(n, rnd, lo, hi)
    xs = (np.arange(n) + rnd.randrange(n)) % n
    idx = np.searchsorted(cuts, xs, side='right') - 1
    return idx, np.minimum(xs - cuts[idx], cuts[idx + 1] - 1 - xs), len(cuts) - 1


def stone_veneer(n, rnd):
    """Dry-stack ledgestone veneer: courses 5-15 cm, stones 15-60 cm, grey, tan and brown."""
    pal = np.array([[118, 114, 108], [134, 124, 108], [102, 98, 94], [142, 132, 116],
                    [96, 86, 74], [124, 118, 112]], np.float32)
    joint = max(2, n // 160)  # half a joint each side: about 1.2 cm joints
    bevel = max(3, n // 60)
    color = np.zeros((n, n, 3), np.float32)
    height = np.zeros((n, n), np.float32)
    rows = _edges(n, rnd, .05, .15)
    for r in range(len(rows) - 1):
        y0, y1 = rows[r], rows[r + 1]
        idx, dx, k = _row_pieces(n, rnd, .15, .6)
        tones = np.array([pal[rnd.randrange(len(pal))] * rnd.uniform(.85, 1.1) for _ in range(k)], np.float32)
        depth = np.array([rnd.uniform(0, .25) for _ in range(k)], np.float32)
        yy = np.arange(y0, y1)
        e = np.minimum(dx[None, :], np.minimum(yy - y0, y1 - 1 - yy)[:, None]).astype(np.float32)
        height[y0:y1] = np.clip((e - joint) / bevel, 0, 1) ** .6 * (.7 + depth[idx][None, :])
        color[y0:y1] = tones[idx][None, :, :]
    g = speckle(n, rnd.randrange(1 << 30), .8)
    blot = soft_noise(n, rnd, n / 10)
    face = height > 0
    color *= ((.82 + .36 * g) * (.88 + .24 * blot))[..., None]
    color[~face] = np.array([46, 44, 41], np.float32) * (.8 + .4 * g[~face, None])
    height = height + .12 * (g - .5) * face + .1 * (blot - .5) * face
    rough = np.where(face, .86 + .08 * (g - .5), .95)
    return color, height, rough


def cedar_shake(n, rnd):
    """Hand-split cedar shakes: 4 rows per metre (25 cm exposure), shakes 10-30 cm wide,
    weathered silver-brown with split grain along the slope."""
    rows = 4
    pal = np.array([[112, 104, 94], [98, 90, 80], [126, 116, 102], [88, 80, 72], [118, 100, 82]], np.float32)
    gap = max(2, n // 100) / 2  # keyway between shakes, about 1 cm
    y = np.arange(n)
    rowf = y * rows / n
    row = rowf.astype(int)
    v = (rowf - row)[:, None] * np.ones((1, n), np.float32)  # 0 top of row, 1 butt edge
    grain = blur_wrap(np.random.RandomState(rnd.randrange(1 << 30)).rand(1, n).repeat(8, 0), 1.2)[0]  # split lines
    grain = (grain - grain.min()) / (grain.max() - grain.min() + 1e-6)
    color = np.zeros((n, n, 3), np.float32)
    streak = np.zeros((n, n), np.float32)
    keyway = np.zeros((n, n), bool)
    for r in range(rows):
        sl = row == r
        idx, dx, k = _row_pieces(n, rnd, .1, .3)
        tones = np.array([pal[rnd.randrange(len(pal))] * rnd.uniform(.85, 1.1) for _ in range(k)], np.float32)
        shift = np.array([rnd.randrange(n) for _ in range(k)])
        color[sl] = tones[idx][None, :, :]
        streak[sl] = grain[(np.arange(n) + shift[idx]) % n][None, :]
        keyway[sl] = (dx < gap)[None, :]
    streak = blur_wrap(streak, .6)
    blot = soft_noise(n, rnd, n / 8)
    height = .25 + .75 * v + .18 * (streak - .5)
    height[keyway] = .05
    shade = (1 + .28 * (streak - .5)) * (.9 + .2 * blot) * (1 + .1 * (v - .5))
    shade[v < .05] *= .7  # shadow under the butt of the row above
    shade[keyway] *= .45
    color *= shade[..., None]
    rough = np.clip(.84 + .1 * (streak - .5), 0, 1)
    return color, blur_wrap(height, .8), rough


def pine_needles(n, rnd):
    """Fallen Douglas-fir needles (2-3 cm) and a few twigs on dark duff, several layers."""
    from PIL import ImageDraw
    base = np.array([52, 40, 30], np.float32) * (.75 + .5 * soft_noise(n, rnd, n / 12))[..., None]
    img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
    hgt = Image.new('L', (n, n), 0)
    dc, dh = ImageDraw.Draw(img), ImageDraw.Draw(hgt)
    cols = [(138, 84, 44), (160, 118, 72), (92, 60, 36), (120, 74, 40), (80, 88, 40)]
    weights = [30, 20, 25, 20, 5]
    count = int(38 * (n / 32) ** 2)
    w = max(1, round(n / 700))

    def line(p0, p1, c, hv, width):
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                q0, q1 = (p0[0] + ox, p0[1] + oy), (p1[0] + ox, p1[1] + oy)
                if max(q0[0], q1[0]) < 0 or min(q0[0], q1[0]) >= n or max(q0[1], q1[1]) < 0 or min(q0[1], q1[1]) >= n:
                    continue
                dc.line([q0, q1], fill=c, width=width)
                dh.line([q0, q1], fill=hv, width=width)

    for layer in range(3):
        for _ in range(count // 3):
            x, y = rnd.uniform(0, n), rnd.uniform(0, n)
            a, ln = rnd.uniform(0, math.pi), rnd.uniform(.02, .03) * n
            c = rnd.choices(cols, weights)[0]
            k = rnd.uniform(.8, 1.15)
            line((x, y), (x + math.cos(a) * ln, y + math.sin(a) * ln), tuple(int(min(255, ch * k)) for ch in c),
                 int(90 + 50 * layer + rnd.uniform(0, 30)), w)
    for _ in range(max(4, n // 25)):  # twigs
        x, y = rnd.uniform(0, n), rnd.uniform(0, n)
        a, ln = rnd.uniform(0, math.pi), rnd.uniform(.05, .12) * n
        line((x, y), (x + math.cos(a) * ln, y + math.sin(a) * ln), (58, 42, 30), 250, max(2, w * 3))
    color = np.asarray(img, np.float32)
    height = blur_wrap(np.asarray(hgt, np.float32) / 255.0, .7)
    rough = np.where(height > .2, .74, .93).astype(np.float32)
    return color, height, rough


def main():
    root, n = sys.argv[1], arg('--size', 1024)
    rnd = random.Random(arg('--seed', 3))
    save(root, 'roof_comp', 'CompShingle_LL', *comp_shingle(n, rnd), strength=6)
    save(root, 'siding_lap_vinyl', 'VinylLap_LL', *vinyl_lap(n, rnd), strength=5)
    save(root, 'garage_door', 'GarageDoor_LL', *garage_door(n, rnd), strength=4)
    save(root, 'door_wood', 'DoorPanel_LL', *door_six(n, rnd), strength=4)
    save(root, 'stone_veneer', 'StoneVeneer_LL', *stone_veneer(n, rnd), strength=6)
    save(root, 'roof_shake', 'CedarShake_LL', *cedar_shake(n, rnd), strength=6)
    save(root, 'needles', 'PineNeedles_LL', *pine_needles(n, rnd), strength=5)


if __name__ == '__main__':
    main()
