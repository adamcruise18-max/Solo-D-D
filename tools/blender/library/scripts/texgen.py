# Soft tiling surface textures for the texture pass (Adam 2026-12-16).
# Each surface gets a detail map (light grey, multiplied with the material color, so the
# Kenney-style flat colors stay) and a normal map. Low contrast on purpose: the art brief
# says no photo-like textures.
#   blender -b --factory-startup -P texgen.py
import os, sys
import numpy as np

N = 256
HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(os.path.dirname(HERE), "textures")
rng = np.random.default_rng(7)
Y, X = np.mgrid[0:N, 0:N] / N  # 0..1, tiles


def noise(sx, sy=None, seed=None):
    """Tiling noise, -1..1. sx/sy = feature size as a fraction of the tile (blur in frequency space)."""
    sy = sx if sy is None else sy
    r = np.random.default_rng(seed) if seed is not None else rng
    w = r.standard_normal((N, N))
    fy = np.fft.fftfreq(N)[:, None] * N
    fx = np.fft.fftfreq(N)[None, :] * N
    g = np.exp(-((fx * sx) ** 2 + (fy * sy) ** 2) * 2)
    o = np.real(np.fft.ifft2(np.fft.fft2(w) * g))
    return o / (np.abs(o).max() + 1e-9)


def ridged(sx, sy=None):
    return 1 - np.abs(noise(sx, sy))


def fract(a):
    return a - np.floor(a)


def smooth(e0, e1, a):
    t = np.clip((a - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


# Each surface: height field 0..1 (for the normal map), detail = color multiplier, normal strength.
def wood():
    warp = noise(0.25, 0.6) * 0.6 + noise(0.08, 0.3) * 0.15
    rings = 0.5 + 0.5 * np.cos(2 * np.pi * (Y * 7 + warp))  # grain runs along U (x)
    streak = noise(0.004, 0.06)
    h = rings * 0.35 + streak * 0.65
    det = 1 - 0.16 * smooth(0.55, 1.0, rings) - 0.06 * (streak * 0.5 + 0.5)
    return h, det, 0.35


def metal():  # brushed steel / aluminium
    h = noise(0.002, 0.15) * 0.7 + noise(0.05) * 0.3
    det = 1 - 0.07 * (h * 0.5 + 0.5)
    return h * 0.5 + 0.5, det, 0.5


def paint_metal():  # painted steel: soft orange peel
    h = noise(0.012) * 0.8 + noise(0.06) * 0.2
    det = 1 - 0.05 * (noise(0.08) * 0.5 + 0.5)
    return h * 0.5 + 0.5, det, 0.35


def plastic():
    h = noise(0.006)
    det = 1 - 0.04 * (noise(0.1) * 0.5 + 0.5)
    return h * 0.5 + 0.5, det, 0.2


def rubber():
    h = noise(0.004) * 0.7 + noise(0.03) * 0.3
    det = 1 - 0.1 * (h * 0.5 + 0.5)
    return h * 0.5 + 0.5, det, 0.6


def cardboard():
    flutes = 0.5 + 0.5 * np.cos(2 * np.pi * X * 32)
    fib = noise(0.003, 0.02) * 0.5 + noise(0.003, 0.02, 3).T * 0.5
    mott = noise(0.12)
    h = flutes * 0.35 + fib * 0.4 + 0.25
    det = 1 - 0.1 * (mott * 0.5 + 0.5) - 0.05 * (fib * 0.5 + 0.5) - 0.03 * flutes
    return h, det, 0.5


def paper():
    fib = noise(0.002, 0.012) * 0.5 + noise(0.012, 0.002, 5) * 0.5
    det = 1 - 0.05 * (noise(0.1) * 0.5 + 0.5) - 0.04 * (fib * 0.5 + 0.5)
    return fib * 0.5 + 0.5, det, 0.3


def weave(n, thick=0.75):
    u, v = fract(X * n), fract(Y * n)
    cx, cy = np.floor(X * n), np.floor(Y * n)
    over = ((cx + cy) % 2 == 0)
    tx = np.sin(np.pi * v) ** 0.6 * np.where(over, 1, 0.55)   # thread along x
    ty = np.sin(np.pi * u) ** 0.6 * np.where(over, 0.55, 1)   # thread along y
    return np.maximum(tx, ty)


def fabric():  # canvas / cotton / upholstery
    h = weave(48)
    det = 1 - 0.12 * (1 - h) - 0.06 * (noise(0.1) * 0.5 + 0.5)
    return h, det, 0.8


def nylon():  # ripstop: fine weave and a grid
    w = weave(96)
    grid = np.maximum(smooth(0.9, 1.0, fract(X * 12)), smooth(0.9, 1.0, fract(Y * 12)))
    h = w * 0.5 + grid * 0.5
    det = 1 - 0.05 * (1 - w) - 0.06 * grid - 0.03 * (noise(0.15) * 0.5 + 0.5)
    return h, det, 0.5


def knit():
    nx, ny = 16, 22
    u = fract(X * nx)
    v = fract(Y * ny + np.abs(u - 0.5) * 0.9)
    lobe = np.sin(np.pi * v) ** 1.2 * (0.6 + 0.4 * np.sin(np.pi * u) ** 0.5)
    fuzz = noise(0.004)
    h = lobe * 0.85 + fuzz * 0.15
    det = 1 - 0.2 * (1 - lobe) - 0.05 * (fuzz * 0.5 + 0.5)
    return h, det, 1.1


def leather():
    cells = ridged(0.03) ** 6
    fine = noise(0.006)
    h = 1 - cells * 0.7 + fine * 0.1
    det = 1 - 0.1 * cells - 0.06 * (noise(0.12) * 0.5 + 0.5)
    return h, det, 0.7


def plush():  # fur, fleece
    h = noise(0.003, 0.008) * 0.6 + noise(0.02) * 0.4
    det = 1 - 0.14 * (h * 0.5 + 0.5)
    return h * 0.5 + 0.5, det, 0.9


def wax():
    h = noise(0.05)
    det = 1 - 0.05 * (h * 0.5 + 0.5)
    return h * 0.5 + 0.5, det, 0.15


def ceramic():
    h = noise(0.08)
    det = 1 - 0.025 * (h * 0.5 + 0.5)
    return h * 0.5 + 0.5, det, 0.1


def foam():
    b = smooth(0.55, 0.85, noise(0.008))
    det = 1 - 0.08 * b - 0.03 * (noise(0.1) * 0.5 + 0.5)
    return 1 - b, det, 0.6


def carpet():
    h = noise(0.0025) * 0.7 + noise(0.03) * 0.3
    det = 1 - 0.18 * (h * 0.5 + 0.5)
    return h * 0.5 + 0.5, det, 0.9


def rope():
    s = 0.5 + 0.5 * np.cos(2 * np.pi * (X * 10 + Y * 10))
    fib = noise(0.002, 0.01)
    h = s * 0.75 + fib * 0.25
    det = 1 - 0.16 * (1 - s) - 0.05 * (fib * 0.5 + 0.5)
    return h, det, 1.0


def film():  # chip bag, foil pouch, trash bag: soft crinkles
    h = ridged(0.05) * 0.6 + ridged(0.02) * 0.4
    det = 1 - 0.06 * (1 - h)
    return h, det, 0.7


def tile():  # acoustic ceiling tile: fissures
    f = smooth(0.82, 0.95, ridged(0.012))
    det = 1 - 0.18 * f - 0.04 * (noise(0.1) * 0.5 + 0.5)
    return 1 - f, det, 0.6


def concrete():
    h = noise(0.01) * 0.6 + noise(0.06) * 0.4
    det = 1 - 0.1 * (h * 0.5 + 0.5)
    return h * 0.5 + 0.5, det, 0.5


SURFACES = dict(wood=wood, metal=metal, paint_metal=paint_metal, plastic=plastic, rubber=rubber,
                cardboard=cardboard, paper=paper, fabric=fabric, nylon=nylon, knit=knit, leather=leather,
                plush=plush, wax=wax, ceramic=ceramic, foam=foam, carpet=carpet, rope=rope, film=film,
                tile=tile, concrete=concrete)


def normal_from_height(h, strength):
    h = (h - h.min()) / (np.ptp(h) + 1e-9)
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength * 4
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength * 4
    n = np.dstack((-dx, -dy, np.ones_like(h)))
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def save(name, rgb, srgb):
    import bpy
    img = bpy.data.images.new(name, N, N, alpha=False)
    img.colorspace_settings.name = "sRGB" if srgb else "Non-Color"
    px = np.ones((N, N, 4), dtype=np.float32)
    px[..., :3] = (rgb ** (1 / 2.2) if srgb else rgb)[::-1]  # stored values; rows bottom-up
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw = os.path.join(TEX, name + ".png")
    img.file_format = "PNG"
    img.save()


def main():
    os.makedirs(TEX, exist_ok=True)
    for k, f in SURFACES.items():
        h, det, s = f()
        det = np.clip(det, 0, 1)
        save(k + "_c", np.dstack([det] * 3), True)
        save(k + "_n", normal_from_height(h, s), False)
        print("TEX", k, round(float(det.min()), 3), round(float(det.mean()), 3))


if __name__ == "__main__":
    main()
