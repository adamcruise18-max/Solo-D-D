"""Cloud images (design/sky.md):  python tools/sky/clouds.py [fair broken overcast] [--size 2048]
Marches rays through 3D clouds (Perlin-Worley shapes, Schneider 2015) and saves how much light each
pixel gets from each side, so that the game can light the clouds for any sun. Two PNGs for each kind,
square roots of the values, stereographic dome (east = +u, north = +v, edge at RIM):
  clouds_<kind>_a.png  R east, G north, B west, A south: light from a low sun on that side
  clouds_<kind>_b.png  R light from a high sun, G light from the sky, B cover (alpha)"""
import argparse, math, os, time
import numpy as np
from numba import njit, prange
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game', 'sky_data')
RIM = 1.02           # dome radius at the image edge; 1.0 is the horizon
R_E = 6360e3
# base (m), thickness (m), size of the shapes (m), cover, soft edge of cover, density (1/m), detail,
# anvil (0 flat layer .. 1 round tops), cirrus 0..1, seed
KINDS = {
    'fair': dict(base=1300, thick=900, size=4200, cover=0.40, soft=0.30, dens=0.022, detail=0.40, round=1.0, cirrus=0.75, seed=11, wave=0.0),
    'broken': dict(base=1100, thick=1400, size=5200, cover=0.52, soft=0.40, dens=0.020, detail=0.36, round=0.8, cirrus=0.35, seed=5, wave=0.0),
    'overcast': dict(base=700, thick=1500, size=9000, cover=0.86, soft=0.75, dens=0.012, detail=0.60, round=0.35, cirrus=0.0, seed=8, wave=0.75),
}


@njit(cache=True)
def _h(x, y, z, s, k):
    n = (x * 73856093) ^ (y * 19349663) ^ (z * 83492791) ^ (s * 2654435 + k * 9176131)
    n = (n ^ (n >> 13)) * 1274126177 & 0x7FFFFFFF
    n = (n ^ (n >> 15)) * 1911520717 & 0x7FFFFFFF
    return ((n ^ (n >> 14)) & 0xFFFFF) / 1048576.0


@njit(cache=True)
def worley(x, y, z, p, s):
    ix, iy, iz = int(math.floor(x)), int(math.floor(y)), int(math.floor(z))
    d = 9.0
    for a in range(ix - 1, ix + 2):
        for b in range(iy - 1, iy + 2):
            for c in range(iz - 1, iz + 2):
                A, B, C = a % p, b % p, c % p
                dx = a + _h(A, B, C, s, 0) - x; dy = b + _h(A, B, C, s, 1) - y; dz = c + _h(A, B, C, s, 2) - z
                d = min(d, dx * dx + dy * dy + dz * dz)
    return max(0.0, 1.0 - math.sqrt(d))


@njit(cache=True)
def _g(X, Y, Z, p, s, dx, dy, dz):
    a = _h(X % p, Y % p, Z % p, s, 7) * 2 * math.pi; c = _h(X % p, Y % p, Z % p, s, 8) * 2 - 1
    r = math.sqrt(1 - c * c)
    return r * math.cos(a) * dx + r * math.sin(a) * dy + c * dz


@njit(cache=True)
def perlin(x, y, z, p, s):
    ix, iy, iz = int(math.floor(x)), int(math.floor(y)), int(math.floor(z))
    x -= ix; y -= iy; z -= iz
    u = x * x * x * (x * (x * 6 - 15) + 10); v = y * y * y * (y * (y * 6 - 15) + 10); w = z * z * z * (z * (z * 6 - 15) + 10)
    t = 0.0
    for i in range(2):
        for j in range(2):
            for k in range(2):
                q = (u if i else 1 - u) * (v if j else 1 - v) * (w if k else 1 - w)
                t += q * _g(ix + i, iy + j, iz + k, p, s, x - i, y - j, z - k)
    return t


@njit(parallel=True, cache=True)
def shape_tile(n, seed):
    """Round shapes: Perlin fbm opened up by Worley fbm. Tiles in x, y, z."""
    t = np.zeros((n, n, n), np.float32)
    for i in prange(n):
        for j in range(n):
            for k in range(n):
                x, y, z = i / n, j / n, k / n
                pf = 0.0; a = 0.5
                for o in range(4):
                    p = 4 << o; pf += a * perlin(x * p, y * p, z * p, p, seed + o); a *= 0.5
                wf = 0.625 * worley(x * 4, y * 4, z * 4, 4, seed + 20) + 0.25 * worley(x * 8, y * 8, z * 8, 8, seed + 21) \
                    + 0.125 * worley(x * 16, y * 16, z * 16, 16, seed + 22)
                pf = min(max(0.5 + pf * 0.95, 0), 1)
                t[i, j, k] = (pf - (wf - 1)) / (2 - wf)
    return t


@njit(parallel=True, cache=True)
def detail_tile(n, seed):
    t = np.zeros((n, n, n), np.float32)
    for i in prange(n):
        for j in range(n):
            for k in range(n):
                x, y, z = i / n, j / n, k / n
                t[i, j, k] = 0.55 * worley(x * 4, y * 4, z * 4, 4, seed) + 0.28 * worley(x * 8, y * 8, z * 8, 8, seed + 1) \
                    + 0.17 * worley(x * 16, y * 16, z * 16, 16, seed + 2)
    return t


@njit(cache=True)
def tri(t, x, y, z):
    n = t.shape[0]
    x = (x - math.floor(x)) * n; y = (y - math.floor(y)) * n; z = (z - math.floor(z)) * n
    i, j, k = int(x), int(y), int(z); x -= i; y -= j; z -= k
    i %= n; j %= n; k %= n; a = (i + 1) % n; b = (j + 1) % n; c = (k + 1) % n
    return (((t[i, j, k] * (1 - z) + t[i, j, c] * z) * (1 - y) + (t[i, b, k] * (1 - z) + t[i, b, c] * z) * y) * (1 - x)
            + ((t[a, j, k] * (1 - z) + t[a, j, c] * z) * (1 - y) + (t[a, b, k] * (1 - z) + t[a, b, c] * z) * y) * x)


@njit(cache=True)
def fbm2(x, y, s, octaves):
    t, a = 0.0, 0.5
    for o in range(octaves):
        t += a * perlin(x, y, 0.37 + o, 1 << 20, s + o); x *= 2.03; y *= 2.03; a *= 0.5
    return t


SPAN, GRID = 130e3, 2048   # the cover map: metres from the middle to the edge, points


@njit(parallel=True, cache=True)
def cover_map(size, seed):
    """R cover changes, G the waves of the cloud base."""
    t = np.zeros((GRID, GRID, 2), np.float32)
    for i in prange(GRID):
        for j in range(GRID):
            x, y = (i / GRID * 2 - 1) * SPAN, (j / GRID * 2 - 1) * SPAN
            t[i, j, 0] = fbm2(x / (size * 2.6), y / (size * 2.6), seed, 3)
            t[i, j, 1] = fbm2(x / 3400, y / 2100, seed + 90, 4)
    return t


@njit(cache=True)
def bil(C, x, y, c):
    x = min(max((x / SPAN + 1) * 0.5 * GRID, 0.0), GRID - 1.01); y = min(max((y / SPAN + 1) * 0.5 * GRID, 0.0), GRID - 1.01)
    i, j = int(x), int(y); x -= i; y -= j
    return (C[i, j, c] * (1 - y) + C[i, j + 1, c] * y) * (1 - x) + (C[i + 1, j, c] * (1 - y) + C[i + 1, j + 1, c] * y) * x


@njit(cache=True)
def density(S, D, C, P, x, y, h, fine):
    """Cloud matter at x, y (m), h 0..1 in the layer. P: thick, size, cover, soft, detail, round, seed, wave."""
    if P[7] > 0:                          # the base goes up and down
        h -= P[7] * max(0.0, 0.35 + bil(C, x, y, 1)) * (1 - h)
    if h <= 0 or h >= 1:
        return 0.0
    thick, size, cover, soft, det, rnd = P[0], P[1], P[2], P[3], P[4], P[5]
    c = cover + soft * 1.6 * bil(C, x, y, 0)
    if c <= 0:
        return 0.0
    # flat base, round top; high clouds need more cover
    top = 0.25 + 0.75 * min(c, 1.0)
    prof = min(h / 0.12, 1.0) * min(max((top - h) / (0.15 + 0.45 * rnd), 0.0), 1.0)
    if prof <= 0:
        return 0.0
    s = tri(S, x / size, y / size, h * thick / size + 0.31)
    v = s * prof - (1 - min(c, 1.0)) - 0.42 * rnd * h * h
    v += 0.18 * (1 - rnd)
    if v <= 0:
        return 0.0
    if fine:
        d = tri(D, x / 1300.0, y / 1300.0, h * thick / 1300.0)
        d = 0.72 * d + 0.28 * tri(D, x / 310.0, y / 310.0, h * thick / 310.0)
        v -= det * (1 - d) * (1 - min(v * 1.6, 1.0)) * 0.55
        if v <= 0:
            return 0.0
    return min(v * 3.2, 1.0)


@njit(cache=True)
def tau_to(S, D, C, P, sig, x, y, h, lx, ly, lz):
    """Cloud between a point and the light (long steps; the far light comes in under the layer)."""
    t, s, ds = 0.0, 0.0, 35.0
    for k in range(7):
        s += ds * 0.5
        t += density(S, D, C, P, x + lx * s, y + ly * s, h + lz * s / P[0], k < 3) * sig * ds
        s += ds * 0.5; ds *= 1.75
    return t


@njit(cache=True)
def lit(tau):
    """Sunlight that gets to a point: direct light and the light that scatters many times (a cloud
    absorbs almost nothing, so deep parts go grey, not black)."""
    return 0.45 * math.exp(-tau) + 0.55 / (1 + 0.16 * tau)


@njit(parallel=True, cache=True)
def dome(S, D, C, P, base, sig, cirrus, n, y0, y1):
    out = np.zeros((y1 - y0, n, 7), np.float32)
    thick = P[0]; seed = int(P[6])
    ce, se = math.cos(math.radians(9)), math.sin(math.radians(9))
    ct, st = math.cos(math.radians(65)), math.sin(math.radians(65))
    for row in prange(y0, y1):
        for col in range(n):
            u = ((col + 0.5) / n * 2 - 1) * RIM; v = (1 - (row + 0.5) / n * 2) * RIM
            r2 = u * u + v * v
            if r2 > 1.0:
                q = 1.0 / math.sqrt(r2); u *= q; v *= q; r2 = 1.0
            dz = max((1 - r2) / (1 + r2), 0.004); q = 2 / (1 + r2); dx, dy = u * q, v * q
            b = R_E * dz
            s0 = -b + math.sqrt(b * b + 2 * R_E * base + base * base)
            tp = base + thick
            s1 = -b + math.sqrt(b * b + 2 * R_E * tp + tp * tp)
            far = 90e3
            L = np.zeros(6); T = 1.0
            if s0 < far:
                s1 = min(s1, s0 + 26e3)
                m = int(min(max((s1 - s0) / 38.0, 40), 190)); ds = (s1 - s0) / m
                s = s0 + ds * _h(col, row, 3, seed, 4)
                for k in range(m):
                    x, y = dx * s, dy * s
                    h = (dz * s + s * s / (2 * R_E) - base) / thick
                    d = density(S, D, C, P, x, y, h, True)
                    if d > 0:
                        a = 1 - math.exp(-d * sig * ds)
                        w = T * a
                        L[0] += w * lit(tau_to(S, D, C, P, sig, x, y, h, ce, 0.0, se))
                        L[1] += w * lit(tau_to(S, D, C, P, sig, x, y, h, 0.0, ce, se))
                        L[2] += w * lit(tau_to(S, D, C, P, sig, x, y, h, -ce, 0.0, se))
                        L[3] += w * lit(tau_to(S, D, C, P, sig, x, y, h, 0.0, -ce, se))
                        up = tau_to(S, D, C, P, sig, x, y, h, 0.0, -ct, st)
                        L[4] += w * lit(up)
                        L[5] += w * (0.25 + 0.75 / (1 + 0.16 * up)) * (0.55 + 0.45 * h)
                        T *= 1 - a
                        if T < 0.01:
                            break
                    s += ds
            al = 1 - T if T >= 0.01 else 1.0
            for c in range(6):
                L[c] = L[c] / max(1 - T, 1e-5)
            if cirrus > 0:                  # thin ice cloud at 9 km, drawn out by the wind
                s = -b + math.sqrt(b * b + 2 * R_E * 9e3 + 81e6)
                x, y = dx * s / 1000, dy * s / 1000
                wx = 7 * fbm2(x / 40, y / 40, seed + 40, 3); wy = 7 * fbm2(x / 40 + 9, y / 40, seed + 44, 3)
                a1, b1 = 0.80 * (x + wx) + 0.6 * (y + wy), -0.6 * (x + wx) + 0.80 * (y + wy)
                f = fbm2(a1 / 34, b1 / 7, seed + 50, 7) + 0.6 * fbm2(x / 45, y / 45, seed + 60, 3)
                ca = min(max(f * 1.9 + 0.02, 0.0), 1.0) ** 1.4 * cirrus * 0.8
                ta = al + (1 - al) * ca
                if ta > 1e-5:
                    for c in range(6):
                        L[c] = (L[c] * al + 0.92 * (1 - al) * ca) / ta
                al = ta
            for c in range(6):
                out[row - y0, col, c] = L[c]
            out[row - y0, col, 6] = al
    return out


def enc(x):
    return (np.sqrt(np.clip(x, 0, 1)) * 255 + 0.5).astype(np.uint8)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('kinds', nargs='*', default=[]); ap.add_argument('--size', type=int, default=2048)
    ap.add_argument('--out', default=OUT)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    D = detail_tile(96, 77)
    for name in a.kinds or KINDS:
        k = KINDS[name]; t0 = time.time()
        S = shape_tile(128, k['seed'])
        P = np.array([k['thick'], k['size'], k['cover'], k['soft'], k['detail'], k['round'], k['seed'], k['wave']], float)
        C = cover_map(float(k['size']), k['seed'])
        img = dome(S, D, C, P, float(k['base']), k['dens'], k['cirrus'], a.size, 0, a.size)
        # empty pixels: light of the mean cloud, so that filtered edges do not go dark
        al = img[..., 6:7]; mean = (img[..., :6] * al).sum((0, 1)) / max(al.sum(), 1)
        img[..., :6] = np.where(al > 0.004, img[..., :6], mean)
        Image.fromarray(enc(img[..., :4]), 'RGBA').save(os.path.join(a.out, 'clouds_%s_a.png' % name))
        Image.fromarray(enc(img[..., 4:7]), 'RGB').save(os.path.join(a.out, 'clouds_%s_b.png' % name))
        print(name, 'cover %.2f' % al.mean(), 'light', mean.round(2), '%.0f s' % (time.time() - t0), flush=True)


if __name__ == '__main__':
    main()
