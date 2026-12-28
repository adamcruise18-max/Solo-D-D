"""Erosion noise (design/graphics-effects.md): one tiling map made by a water simulation.

    python3 tools/textures/erosion.py            # writes game/look_data/erosion.png

Rain drops run down a random height field, take soil from steep places and leave it in flat places.
The image has no colour: R = height, G = flow (where much water ran), B = pools
(wide places where water and soil collect).
game/weathered.py uses it for puddles, mud, stains and small bumps on the ground. Same seed, same image."""
import os
import sys

import numpy as np

SIZE, SEED = 1024, 97078
DROPS, BATCH, STEPS = 260000, 5200, 70
INERTIA, CAPACITY, ERODE, SETTLE, DRY = 0.35, 6.0, 0.30, 0.10, 0.015


def base(n, rng, power=3.4):
    """Tiling random hills: white noise with less strength at high frequencies, 0..1."""
    f = np.fft.fftfreq(n) * n
    r = np.hypot(f[:, None], f[None, :])
    r[0, 0] = 1
    spec = np.fft.fft2(rng.standard_normal((n, n))) * (np.maximum(r, 3.0) ** (-power / 2 - 0.5))
    spec[0, 0] = 0
    return unit(np.fft.ifft2(spec).real)


def unit(a, lo=0.0, hi=100.0):
    """Stretch the values between two percentiles to 0..1."""
    a0, a1 = np.percentile(a, (lo, hi))
    return np.clip((a - a0) / max(a1 - a0, 1e-12), 0, 1)


def blur(a, s):
    """Gaussian blur of a tiling image."""
    f = np.fft.fftfreq(a.shape[0])
    g = np.exp(-2 * (np.pi * s) ** 2 * (f[:, None] ** 2 + f[None, :] ** 2))
    return np.fft.ifft2(np.fft.fft2(a) * g).real


def erode(h, rng, drops=DROPS, batch=BATCH, steps=STEPS):
    """(height, flow, sediment) after the rain. All edges tile."""
    n = h.shape[0]
    h = h * n * 0.12            # height in pixels
    flow, left = np.zeros_like(h), np.zeros_like(h)

    def corners(p):
        i = np.floor(p).astype(int)
        f = p - i
        x, y = i[:, 0] % n, i[:, 1] % n
        x1, y1 = (x + 1) % n, (y + 1) % n
        u, v = f[:, 0], f[:, 1]
        return ((x, y), (x1, y), (x, y1), (x1, y1)), ((1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v), u, v

    for _ in range(drops // batch):
        p = rng.random((batch, 2)) * n
        d = np.zeros((batch, 2))
        water, load, speed = np.ones(batch), np.zeros(batch), np.ones(batch)
        for _ in range(steps):
            at, w, u, v = corners(p)
            a, b, c, e = (h[q] for q in at)
            here = a * w[0] + b * w[1] + c * w[2] + e * w[3]
            g = np.stack([(b - a) * (1 - v) + (e - c) * v, (c - a) * (1 - u) + (e - b) * u], 1)
            d = d * INERTIA - g * (1 - INERTIA)
            d /= np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-9)[:, None]
            q = p + d
            at2, w2, _, _ = corners(q)
            fall = here - sum(h[k] * m for k, m in zip(at2, w2))
            room = np.maximum(fall, 0.01) * speed * water * CAPACITY
            put = np.where(fall < 0, np.minimum(-fall, load), np.maximum(load - room, 0) * SETTLE)
            take = np.where((fall > 0) & (load < room), np.minimum((room - load) * ERODE, fall), 0)
            change = put - take
            for k, m in zip(at, w):
                np.add.at(h, k, change * m)
                np.add.at(left, k, put * m)
                np.add.at(flow, k, water * m)
            load += take - put
            speed = np.sqrt(np.maximum(speed ** 2 + fall * 0.5, 0.01))
            water *= 1 - DRY
            p = q
    return h, flow, left


def make(size=SIZE, seed=SEED, drops=DROPS, batch=BATCH):
    """uint8 image (size, size, 3)."""
    rng = np.random.default_rng(seed)
    h, flow, left = erode(base(size, rng), rng, drops, batch)
    h = blur(h, 0.7)
    out = np.stack([unit(h, 0.5, 99.5), unit(np.log1p(blur(flow, 0.6)), 5, 99.5),
                    unit(blur(np.log1p(flow) + 0.5 * np.log1p(np.maximum(left, 0)), 7.0), 30, 99.5)], 2)
    return np.round(out * 255).astype(np.uint8)


if __name__ == '__main__':
    from PIL import Image
    here = os.path.dirname(os.path.abspath(__file__))
    to = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', '..', 'game', 'look_data', 'erosion.png')
    Image.fromarray(make()).save(to)
    print('saved', os.path.normpath(to), os.path.getsize(to) // 1024, 'KB')
