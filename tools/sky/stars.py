"""Night sky images (design/sky.md):  python tools/sky/stars.py  (needs numpy, scipy, pillow)
Real star positions, colours and Milky Way outline from d3-celestial (BSD 3-clause, (c) 2015 Olaf
Frohn): stars.8.json, mw.json. Writes game/sky_data/stars.png (equirect in RA and dec, for the
Blender Environment Texture node) and moon.png (the near side, north up; seas at their real places)."""
import json, math, os, urllib.request
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game', 'sky_data')
SRC = 'https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/'
W, H = 4096, 2048


def get(name):
    with urllib.request.urlopen(SRC + name, timeout=60) as r:
        return json.load(r)['features']


def px(ra, dec):
    return ((0.5 - ra / 360) % 1) * W, (0.5 - dec / 180) * H


def colour(bv):
    """Star colour from the B-V index (weak, as the eye sees it)."""
    t = min(max((bv + 0.3) / 1.9, 0), 1)
    c = np.array([0.72 + 0.55 * t, 0.86 + 0.08 * t, 1.12 - 0.62 * t])
    return c / c.max()


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x < 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


def noise(shape, seed, falloff):
    """Noise with all sizes, 0..1, that joins at the left and right edges."""
    f = np.fft.rfft2(np.random.default_rng(seed).standard_normal(shape))
    k = np.hypot(np.fft.fftfreq(shape[0])[:, None] * shape[0], np.fft.rfftfreq(shape[1])[None] * shape[1])
    n = np.fft.irfft2(f / np.maximum(k, 3) ** falloff, shape)
    n = (n - n.mean()) / n.std()
    return np.clip(0.5 + n * 0.22, 0, 1)


def stars():
    img = np.zeros((H, W, 3), np.float32)
    # Milky Way: 5 outlines, from faint to bright, made soft and given dust
    h, w = H // 2, W // 2
    mw = np.zeros((h, w), np.float32)
    for f in get('mw.json'):
        # even-odd fill: each ring, closed at the north edge if it goes round the sky
        lay = np.zeros((h, w), bool)
        for poly in f['geometry']['coordinates']:
            for ring in poly:
                pts, last = [], None
                for ra, dec in ring:
                    x, y = px(ra, dec); x, y = x / 2, y / 2
                    if last is not None:
                        x += w * round((last - x) / w)
                    last = x; pts.append((x, y))
                if abs(pts[0][0] - pts[-1][0]) > w / 2:
                    x0 = pts[0][0]; turn = w if pts[-1][0] > x0 else -w
                    pts += [(x0 + turn, pts[0][1]), (x0 + turn, -9), (x0, -9)]
                one = np.zeros((h, w), bool)
                for k in (-2 * w, -w, 0, w, 2 * w):
                    im = Image.new('1', (w, h)); ImageDraw.Draw(im).polygon([(x + k, y) for x, y in pts], fill=1)
                    one |= np.asarray(im)
                lay ^= one
        mw += lay
    soft = lambda r: gaussian_filter(mw, (r, r), mode=('nearest', 'wrap'))
    mw = (soft(26) * 0.55 + soft(9) * 0.30 + soft(3) * 0.15) / 5
    # fade with the angle from the middle line of the Milky Way (its pole: RA 192.86, dec 27.13)
    ra = np.radians((0.5 - (np.arange(w) + 0.5) / w) * 360)[None]; dec = np.radians((0.5 - (np.arange(h) + 0.5) / h) * 180)[:, None]
    pd = math.radians(27.13)
    lat = np.degrees(np.arcsin(np.sin(dec) * math.sin(pd) + np.cos(dec) * math.cos(pd) * np.cos(ra - math.radians(192.86))))
    dust, grain = noise((h, w), 4, 1.25), noise((h, w), 9, 1.0)
    lane = 1 - 0.55 * np.exp(-((lat + 1 + (dust - 0.5) * 14) / 2.6) ** 2) * np.clip(dust * 1.8 - 0.3, 0, 1)
    mw = mw ** 1.2 * np.exp(-(lat / 13) ** 2) * lane * (0.25 + 1.5 * dust) * (0.75 + 0.5 * grain)
    big = np.asarray(Image.fromarray(mw.astype(np.float32)).resize((W, H), Image.BICUBIC))
    img += np.clip(big, 0, 1)[..., None] * np.array([0.110, 0.104, 0.110])
    n = 0
    for s in get('stars.8.json'):
        ra, dec = s['geometry']['coordinates']; m = s['properties']['mag']
        if m > 7.2:
            continue
        x, y = px(ra, dec); stretch = 1 / max(math.cos(math.radians(dec)), 0.02)
        flux = 1.5 * 10 ** (-0.4 * m * 0.72)
        sig = 0.62 + 0.22 * max(0, 2.0 - m) ** 0.7
        c = colour(float(s['properties']['bv'] or 0.4)) * flux * 1.6
        rx = min(int(3 * sig * stretch) + 2, W // 2 - 1); ry = int(3 * sig) + 2
        xs = np.arange(int(x) - rx, int(x) + rx + 1); ys = np.arange(max(int(y) - ry, 0), min(int(y) + ry + 1, H))
        g = np.exp(-((ys + 0.5 - y)[:, None] ** 2 + ((xs + 0.5 - x)[None] / stretch) ** 2) / (2 * sig * sig))
        img[np.ix_(ys, xs % W)] += g[..., None] * c
        n += 1
    Image.fromarray((srgb(img) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, 'stars.png'))
    print('stars', n)


# seas of the Moon: longitude (east +), latitude, half width, half height (deg), darkness
SEAS = [(-15.6, 32.8, 18, 15, 1), (17.5, 28, 11, 10, 1), (31, 8.5, 13, 11, 1), (59, 17, 8, 6.5, 1),
        (51, -7.8, 11, 12, .8), (35, -15, 7, 7, .8), (-57, 18, 14, 26, .9), (-45, 0, 14, 12, .8),
        (-38.6, -24.4, 8, 7.5, .9), (-17, -21, 12, 9, .7), (-23, -10, 8, 7, .7), (3.6, 13.3, 5, 4.5, .7),
        (1, 56, 28, 3.5, .6), (-31, 7.5, 9, 8, .7), (-32, 44, 5, 4, .8)]
RAYS = [(-11.4, -43.3, 2.2), (-20, 9.6, 1.7), (-38, 8, 1.2), (-47.5, 23.7, 0.9)]  # Tycho, Copernicus, ...


def moon(n=512):
    y, x = np.mgrid[0:n, 0:n]
    x = (x + 0.5) / n * 2 - 1; y = 1 - (y + 0.5) / n * 2
    z = np.sqrt(np.clip(1 - x * x - y * y, 0, 1))
    lat, lon = np.degrees(np.arcsin(np.clip(y, -1, 1))), np.degrees(np.arctan2(x, z + 1e-6))
    a, b = noise((n, n), 3, 1.3), noise((n, n), 5, 0.8)
    alb = np.full((n, n), 0.80) + (b - 0.5) * 0.25
    dark = np.zeros((n, n))
    for lo, la, w, h, k in SEAS:
        d = np.hypot((lon - lo) * np.cos(np.radians(la)) / w, (lat - la) / h) + (a - 0.5) * 0.9
        dark = np.maximum(dark, k * np.clip((1.12 - d) / 0.35, 0, 1))
    alb -= dark * 0.36
    for lo, la, s in RAYS:
        ax, ay = math.radians(lo), math.radians(la)
        c = np.array([math.cos(ay) * math.sin(ax), math.sin(ay), math.cos(ay) * math.cos(ax)])
        ang = np.degrees(np.arccos(np.clip(x * c[0] + y * c[1] + z * c[2], -1, 1)))
        th = np.arctan2(y - c[1], x - c[0])
        ray = np.clip(np.sin(th * 7 + a * 5) * np.sin(th * 3 + 1), 0, 1) ** 2
        alb += 0.22 * s * np.exp(-ang / (1.6 * s)) + 0.10 * s * ray * np.exp(-ang / (9 * s))
    alb = gaussian_filter(alb, 2.5)
    Image.fromarray((np.clip(alb, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, 'moon.png'))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    stars(); moon()
