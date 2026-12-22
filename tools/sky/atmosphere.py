"""Sky colours of clear air (design/sky.md): Rayleigh, Mie and ozone, many scatters (Hillaire 2020).
Run with a Python that has bpy, numba, numpy:  python tools/sky/atmosphere.py
Writes game/sky_data/atmosphere.exr (one 64 x 64 tile per sun height, stacked in v; u = sqrt(angle
from the sun direction round the horizon / 180), v = sqrt(height / 90)) and atmosphere.json (sun
colour, zenith, horizon and mean sky for each sun height, for sunlight 1 outside the air)."""
import json, math, os
import numpy as np
from numba import njit, prange

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game', 'sky_data')
N = 64
ALTS = [-18, -16, -14, -12, -10.5, -9, -8, -7, -6, -5, -4, -3.2, -2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4, 3.2,
        4, 5, 6, 8, 10, 12, 15, 18, 22, 26, 30, 35, 40, 46, 52, 58, 64, 70]
RG, RT = 6360.0, 6460.0
R_S = np.array([5.802e-3, 13.558e-3, 33.1e-3])   # 1/km
OZ = np.array([0.650e-3, 1.881e-3, 0.085e-3])
M_S, M_A = 5.0e-3, 0.6e-3                         # a little winter haze
G = 0.8


@njit(cache=True)
def dens(h):
    return math.exp(-h / 8.0), math.exp(-h / 1.2), max(0.0, 1 - abs(h - 25) / 15)


@njit(cache=True)
def ext(h, c):
    r, m, o = dens(h)
    return R_S[c] * r + (M_S + M_A) * m + OZ[c] * o


@njit(cache=True)
def hit(r, mu):
    """Distance to the ground (positive flag) or to the top of the air."""
    d = r * r * (mu * mu - 1) + RG * RG
    if mu < 0 and d >= 0:
        return -r * mu - math.sqrt(d), True
    return -r * mu + math.sqrt(max(0.0, r * r * (mu * mu - 1) + RT * RT)), False


@njit(parallel=True, cache=True)
def trans_table(nh, nm):
    t = np.zeros((nh, nm, 3))
    for i in prange(nh):
        r = RG + 100.0 * (i / (nh - 1)) ** 2 + 0.001
        for j in range(nm):
            mu = -0.25 + 1.25 * (j / (nm - 1)) ** 2 if j else -0.25
            d, g = hit(r, mu)
            if g:
                continue
            n = 200
            tau = np.zeros(3)
            for k in range(n):
                s = d * ((k + 0.5) / n) ** 2
                w = d * (((k + 1) / n) ** 2 - (k / n) ** 2)
                h = math.sqrt(r * r + s * s + 2 * r * s * mu) - RG
                for c in range(3):
                    tau[c] += ext(h, c) * w
            for c in range(3):
                t[i, j, c] = math.exp(-tau[c])
    return t


@njit(cache=True)
def sample(t, h, mu, c):
    nh, nm = t.shape[0], t.shape[1]
    x = math.sqrt(min(max(h, 0) / 100.0, 1.0)) * (nh - 1)
    y = math.sqrt(min(max((mu + 0.25) / 1.25, 0.0), 1.0)) * (nm - 1)
    i, j = min(int(x), nh - 2), min(int(y), nm - 2)
    a, b = x - i, y - j
    return ((t[i, j, c] * (1 - b) + t[i, j + 1, c] * b) * (1 - a)
            + (t[i + 1, j, c] * (1 - b) + t[i + 1, j + 1, c] * b) * a)


@njit(cache=True)
def march(T, MS, r0, mu, mus, nu, iso, L, F):
    """Light along one ray. iso: phase 1/4pi and F = transfer (to make the MS table)."""
    d, g = hit(r0, mu)
    n = 40 if iso else 96
    th = np.ones(3)
    pr = 3 / (16 * math.pi) * (1 + nu * nu)
    pm = 3 / (8 * math.pi) * (1 - G * G) * (1 + nu * nu) / ((2 + G * G) * (1 + G * G - 2 * G * nu) ** 1.5)
    if iso:
        pr = pm = 1 / (4 * math.pi)
    for k in range(n):
        s = d * ((k + 0.5) / n) ** 2
        w = d * (((k + 1) / n) ** 2 - (k / n) ** 2)
        r = math.sqrt(r0 * r0 + s * s + 2 * r0 * s * mu)
        h = r - RG
        ms = (r0 * mus + s * nu) / r
        dr, dm, _ = dens(h)
        for c in range(3):
            sr, sm = R_S[c] * dr, M_S * dm
            e = ext(h, c)
            tr = math.exp(-e * w)
            src = (sr * pr + sm * pm) * sample(T, h, ms, c)
            if not iso:
                src += (sr + sm) * sample(MS, h, ms, c)
            q = th[c] * (1 - tr) / e
            L[c] += src * q
            F[c] += (sr + sm) * q
            th[c] *= tr
    if g:
        r = RG
        ms = (r0 * mus + d * nu) / r
        for c in range(3):
            L[c] += th[c] * 0.15 / math.pi * max(ms, 0) * sample(T, 0.0, ms, c)


@njit(parallel=True, cache=True)
def ms_table(T, nh, nm):
    out = np.zeros((nh, nm, 3))
    for i in prange(nh):
        r0 = RG + 100.0 * (i / (nh - 1)) ** 2 + 0.001
        for j in range(nm):
            mus = -0.25 + 1.25 * (j / (nm - 1)) ** 2
            ss = math.sqrt(max(0, 1 - mus * mus))
            L, F = np.zeros(3), np.zeros(3)
            for a in range(8):
                mu = -1 + (a + 0.5) / 4
                sv = math.sqrt(1 - mu * mu)
                for b in range(8):
                    nu = mu * mus + sv * ss * math.cos((b + 0.5) / 8 * math.pi)
                    march(T, T, r0, mu, mus, nu, True, L, F)
            for c in range(3):
                out[i, j, c] = (L[c] / 64) / (1 - F[c] / 64)
    return out


@njit(parallel=True, cache=True)
def tile(T, MS, alt):
    out = np.zeros((N, N, 3))
    r0 = RG + 0.08
    mus, ss = math.sin(alt), math.cos(alt)
    for v in prange(N):
        el = (v / (N - 1)) ** 2 * math.pi / 2
        mu, sv = math.sin(el), math.cos(el)
        for u in range(N):
            az = (u / (N - 1)) ** 2 * math.pi
            F = np.zeros(3)
            march(T, MS, r0, mu, mus, mu * mus + sv * ss * math.cos(az), False, out[v, u], F)
    return out


def main():
    T = trans_table(64, 256)
    MS = ms_table(T, 32, 64)
    el = (np.arange(N) / (N - 1)) ** 2 * math.pi / 2
    az = (np.arange(N) / (N - 1)) ** 2 * math.pi
    solid = (np.gradient(el) * np.cos(el))[:, None] * np.gradient(az)[None, :]
    rows, atlas = [], np.zeros((N * len(ALTS), N, 4), np.float32)
    for i, a in enumerate(ALTS):
        t = tile(T, MS, math.radians(a))
        mean = (t * solid[..., None]).sum((0, 1)) / solid.sum()
        scale = float(t.mean(2).max())
        atlas[i * N:(i + 1) * N, :, :3] = t / scale
        rows.append({'alt': a, 'scale': scale, 'mean': mean.tolist(), 'zenith': t[-1].mean(0).tolist(),
                     'horizon': np.average(t[8:14].mean(0), axis=0, weights=np.gradient(az)).tolist(),
                     'sun': [sample(T, 0.08, math.sin(math.radians(a)), c) for c in range(3)]})
    atlas[..., 3] = 1
    os.makedirs(OUT, exist_ok=True)
    json.dump({'n': N, 'rows': rows}, open(os.path.join(OUT, 'atmosphere.json'), 'w'), indent=0)
    import bpy
    im = bpy.data.images.new('atmosphere', N, N * len(ALTS), alpha=True, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(atlas.ravel())
    im.filepath_raw = os.path.join(OUT, 'atmosphere.exr'); im.file_format = 'OPEN_EXR'; im.save()
    for r in rows[::4]:
        print(r['alt'], ['%.2e' % x for x in r['mean'] + r['horizon'] + r['sun']])


if __name__ == '__main__':
    main()
