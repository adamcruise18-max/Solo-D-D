"""Make leaf, needle, twig, grass-blade and birch-bark textures (design/plants-realistic.md 1).

    python -I tools/textures/foliage.py OUT_ROOT [--size 1024] [--seed 5]

Cards are RGBA (alpha = leaf shape) in a 2 x 2 atlas of 4 variants: <Id>_Color.png,
<Id>_NormalGL.jpg, <Id>_Roughness.jpg under OUT_ROOT/<key>/<Id>/. Each card shows a branch tip
growing up from the bottom middle of its cell, seen from the front. Drawn at 2x and scaled down,
so edges are smooth. Realistic colours for a Portland winter (Adam chose realistic, 2026-12-16).
- foliage/FirSpray_LL: Douglas fir branchlets, flat sprays of 2-3 cm needles.
- foliage/CedarSpray_LL: western red cedar and arborvitae, flat drooping scale sprays.
- foliage/JuniperSpray_LL: blue-green juniper, prickly sprays.
- foliage/RhodoLeaves_LL: rhododendron whorls of long leathery leaves with a winter bud.
- foliage/LaurelLeaves_LL: laurel twigs with glossy oval leaves.
- foliage/BoxwoodLeaves_LL: boxwood twigs with small opposite leaves.
- foliage/Twigs_LL: fine bare twigs with buds (tips of leafless trees).
- grass_blade/GrassBlade_LL: 8 blade colours side by side (u across, v root to tip); opaque.
- grass_card/GrassClump_LL: grass cards (side view): kept lawn, overgrown, dry mix, coarse.
- foliage/PlantAtlas_LL: all leaf cards in one atlas (layout ATLAS), so plants share one material.
- bark/BirchBark_LL: white birch bark with dark lenticels, seamless (1 tile = 1 m).
"""
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from procedural import blur_wrap, normal_from_height, soft_noise, speckle  # noqa: E402

SS = 2  # supersampling


def arg(name, default):
    a = sys.argv
    return type(default)(a[a.index(name) + 1]) if name in a else default


class Card:
    """One atlas being drawn at SS x size: colour (RGBA) and height (L). Each cell is drawn on
    its own layer and cut to its box, so a leaf never spills into the next cell."""

    def __init__(self, n):
        self.n = n * SS
        self.rgba = Image.new('RGBA', (self.n, self.n), (0, 0, 0, 0))
        self.h = Image.new('L', (self.n, self.n), 0)
        self.box = None
        self._layer()

    def _layer(self):
        self.lr = Image.new('RGBA', (self.n, self.n), (0, 0, 0, 0))
        self.lh = Image.new('L', (self.n, self.n), 0)
        self.dc = ImageDraw.Draw(self.lr)
        self.dh = ImageDraw.Draw(self.lh)

    def _flush(self):
        if self.box:
            self.rgba.paste(self.lr.crop(self.box), self.box[:2])
            self.h.paste(self.lh.crop(self.box), self.box[:2])
        self.box = None

    def cell(self, i):
        """Start atlas cell i (0..3, 2 x 2). Returns its origin and size (px)."""
        self._flush()
        self._layer()
        s = self.n // 2
        ox, oy = (i % 2) * s, (i // 2) * s
        self.box = (ox, oy, ox + s, oy + s)
        return ox, oy, s

    def line(self, p0, p1, rgb, w, hv):
        self.dc.line([p0, p1], fill=(*rgb, 255), width=max(1, int(w)))
        self.dh.line([p0, p1], fill=int(hv), width=max(1, int(w)))

    def poly(self, pts, rgb, hv):
        self.dc.polygon(pts, fill=(*rgb, 255))
        self.dh.polygon(pts, fill=int(hv))

    def ellipse(self, c, r, rgb, hv):
        box = [c[0] - r, c[1] - r, c[0] + r, c[1] + r]
        self.dc.ellipse(box, fill=(*rgb, 255))
        self.dh.ellipse(box, fill=int(hv))

    def done(self, rough, size):
        """Scale down. Returns colour (RGBA uint8), height 0..1, roughness 0..1 (arrays)."""
        self._flush()
        rgba = self.rgba.resize((size, size), Image.LANCZOS)
        h = np.asarray(self.h.resize((size, size), Image.LANCZOS), np.float32) / 255.0
        a = np.asarray(rgba, np.float32)
        # Colour bleed under transparent pixels (no dark fringes with mipmaps): blur the colour
        # where alpha is low.
        col = a[..., :3]
        al = a[..., 3:4] / 255.0
        acc = np.zeros_like(col)
        wsum = np.zeros_like(al)
        for k in (2, 6, 16):
            acc += np.stack([blur_wrap(col[..., c] * al[..., 0], k) for c in range(3)], -1)
            wsum += blur_wrap(al[..., 0], k)[..., None]
        bleed = acc / np.maximum(wsum, 1e-4)
        col = np.where(al > .02, col, bleed)
        out = np.concatenate([np.clip(col, 0, 255), a[..., 3:4]], -1).astype(np.uint8)
        r = np.where(a[..., 3] > 8, rough, 1.0).astype(np.float32)
        return out, h, r


def jitter(rnd, rgb, k=.12):
    f = rnd.uniform(1 - k, 1 + k)
    return tuple(int(max(0, min(255, c * f * rnd.uniform(.95, 1.05)))) for c in rgb)


def leaf_outline(base, ang, length, width, bend=0.0, tip=1.6, steps=14):
    """Leaf polygon: from the base along angle `ang` (radians, 0 = up), half width
    width/2 * sin(pi t)^(1/tip) shape; `bend` = sideways curve (fraction of the length)."""
    ux, uy = math.sin(ang), -math.cos(ang)  # image y goes down
    vx, vy = -uy, ux
    bend *= length
    left, right = [], []
    for i in range(steps + 1):
        t = i / steps
        half = width / 2 * math.sin(math.pi * min(1, t ** .85)) ** (1 / tip)
        off = bend * 4 * t * (1 - t)
        cx, cy = base[0] + ux * length * t + vx * off, base[1] + uy * length * t + vy * off
        left.append((cx + vx * half, cy + vy * half))
        right.append((cx - vx * half, cy - vy * half))
    return left + right[::-1], (ux, uy), (vx, vy)


def draw_leaf(card, base, ang, length, width, rgb, rnd, hv=170, rib=True, tip=1.6):
    """A leaf with a raised middle: nested outlines (lighter, higher toward the middle) and a
    midrib line."""
    bend = rnd.uniform(-.08, .08)
    pts, (ux, uy), _ = leaf_outline(base, ang, length, width, bend, tip)
    dark = tuple(int(c * .72) for c in rgb)
    card.poly(pts, dark, hv - 40)
    for k, s in ((.82, .9), (.6, 1.0), (.35, 1.08)):
        inner, _, _ = leaf_outline(base, ang, length * (1 - (1 - k) * .25), width * k, bend, tip)
        card.poly(inner, tuple(int(min(255, c * s)) for c in rgb), hv - 40 + 40 * (1 - k + .35))
    if rib:
        tipp = (base[0] + ux * length * .92, base[1] + uy * length * .92)
        card.line(base, tipp, tuple(int(min(255, c * 1.35 + 18)) for c in rgb), max(1, width * .05), hv + 10)


def stem(card, pts, rgb, w0, w1, hv=150):
    for i in range(len(pts) - 1):
        t = i / max(1, len(pts) - 2)
        card.line(pts[i], pts[i + 1], rgb, w0 + (w1 - w0) * t, hv)


def path(p, ang, length, n, rnd, wobble=.08, droop=0.0):
    """Points along a gently curving line from p (angle 0 = up)."""
    pts = [p]
    x, y = p
    for i in range(n):
        ang += rnd.uniform(-wobble, wobble) + droop / n
        x += math.sin(ang) * length / n
        y -= math.cos(ang) * length / n
        pts.append((x, y))
    return pts, ang


# --- conifer sprays ---
def fir_spray(size, rnd):
    """Douglas fir: one flat branch spray (a cell is about 80 cm). Main shoot with alternate side
    shoots and twiglets; needles 2-3 cm in two flat rows that point forward, with gaps between."""
    card = Card(size)
    greens = [(36, 62, 30), (42, 70, 34), (32, 56, 28), (48, 76, 38)]
    for i in range(4):
        ox, oy, s = card.cell(i)
        cm = s / 80
        g = rnd.choice(greens)
        twigs = []

        def grow(p, ang, length, level):
            n = 10 if level == 0 else 4
            pts, _ = path(p, ang, length, n, rnd, .04, .05)
            twigs.append((pts, level))
            if level < 2:
                for k in range(1, len(pts) - 1):
                    side = 1 if (k + level) % 2 else -1
                    f = 1 - k / (len(pts) - 1)
                    grow(pts[k], ang + side * rnd.uniform(.95, 1.2), length * (.56 if level == 0 else .5) * (.4 + .6 * f), level + 1)

        grow((ox + s * .5, oy + s * .98), rnd.uniform(-.1, .1), s * .9, 0)
        for pts, level in twigs:
            stem(card, pts, (100, 80, 56), cm * (.6 if level == 0 else .3), cm * .2)
        for pts, level in twigs:
            for k in range(len(pts) - 1):
                a, b = pts[k], pts[k + 1]
                ang = math.atan2(b[0] - a[0], -(b[1] - a[1]))
                nq = max(2, int(math.hypot(b[0] - a[0], b[1] - a[1]) / (cm * .38)))
                for q in range(nq):
                    t = q / nq
                    c = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
                    for side in (-1, 1):
                        na = ang + side * rnd.uniform(.85, 1.3)
                        ln = cm * rnd.uniform(2.0, 3.0) * (.75 if level == 2 else 1)
                        e = (c[0] + math.sin(na) * ln, c[1] - math.cos(na) * ln)
                        col = jitter(rnd, g, .14)
                        card.line(c, e, col, max(2.4, cm * .22), 150 + rnd.uniform(-20, 30))
                        card.line(((c[0] * .4 + e[0] * .6), (c[1] * .4 + e[1] * .6)), e,
                                  tuple(min(255, int(v * 1.25)) for v in col), max(1.2, cm * .1), 170)
    return card.done(.62, size)


def scale_spray(size, rnd, greens, droop=.9, prickly=False):
    """Cedar, arborvitae, juniper: flat, lacy sprays in 4 levels; shoots covered with scales
    (or short prickles for juniper)."""
    card = Card(size)
    for i in range(4):
        ox, oy, s = card.cell(i)
        g = rnd.choice(greens)
        lens, widths = (.8, .33, .16, .075), (.016, .013, .010, .008)

        def branch(p, ang, level):
            pts, _ = path(p, ang, s * lens[level] * rnd.uniform(.85, 1.1), 7, rnd, .05, droop * .12)
            w = s * widths[level]
            for k in range(len(pts) - 1):
                col = jitter(rnd, g, .08)
                card.line(pts[k], pts[k + 1], col, w, 150 + 12 * level)
                if prickly:
                    for side in (-1, 1):
                        na = math.atan2(pts[k + 1][0] - pts[k][0], -(pts[k + 1][1] - pts[k][1])) + side * .6
                        ln = w * 2.2
                        e = (pts[k][0] + math.sin(na) * ln, pts[k][1] - math.cos(na) * ln)
                        card.line(pts[k], e, jitter(rnd, g, .15), max(1, w * .3), 175)
                for q in range(4):  # overlapping scales: lighter dots along the shoot
                    t = q / 4
                    c = (pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t)
                    card.ellipse(c, w * .55, jitter(rnd, tuple(min(255, int(v * 1.12)) for v in g), .06), 180 + 8 * level)
            if level < 3:
                for k in range(1, len(pts) - 1):
                    side = 1 if (k + level) % 2 else -1
                    branch(pts[k], ang + side * rnd.uniform(.7, 1.0), level + 1)

        branch((ox + s * .5, oy + s * .98), rnd.uniform(-.15, .15), 0)
    return card.done(.7, size)


# --- broadleaf shrubs ---
def rhodo_leaves(size, rnd):
    card = Card(size)
    greens = [(34, 62, 28), (40, 70, 32), (30, 55, 27)]
    for i in range(4):
        ox, oy, s = card.cell(i)
        c = (ox + s * .5, oy + s * .62)
        stem(card, [(ox + s * .5, oy + s * .99), c], (88, 70, 52), s * .02, s * .015)
        n = rnd.randint(7, 10)
        a0 = rnd.uniform(0, 1)
        for k in range(n):
            ang = a0 + 2 * math.pi * k / n + rnd.uniform(-.15, .15)
            draw_leaf(card, c, ang, s * rnd.uniform(.32, .42), s * rnd.uniform(.1, .14), jitter(rnd, rnd.choice(greens)), rnd)
        card.ellipse(c, s * .035, (96, 104, 58), 220)  # winter flower bud
    return card.done(.4, size)


def laurel_leaves(size, rnd):
    card = Card(size)
    greens = [(38, 74, 30), (44, 82, 34), (34, 66, 28)]
    for i in range(4):
        ox, oy, s = card.cell(i)
        pts, _ = path((ox + s * .5, oy + s * .98), rnd.uniform(-.2, .2), s * .85, 8, rnd, .08)
        stem(card, pts, (70, 86, 44), s * .014, s * .008)
        for k in range(1, len(pts)):
            side = 1 if k % 2 else -1
            a = math.atan2(pts[k][0] - pts[k - 1][0], -(pts[k][1] - pts[k - 1][1]))
            draw_leaf(card, pts[k], a + side * rnd.uniform(.5, .9), s * rnd.uniform(.22, .3), s * rnd.uniform(.09, .12),
                      jitter(rnd, rnd.choice(greens)), rnd, tip=1.3)
        draw_leaf(card, pts[-1], a, s * .2, s * .08, jitter(rnd, greens[1]), rnd)
    return card.done(.33, size)


def boxwood_leaves(size, rnd):
    card = Card(size)
    greens = [(58, 92, 34), (50, 84, 30), (66, 98, 38)]
    for i in range(4):
        ox, oy, s = card.cell(i)

        def twig(p, ang, length, level):
            pts, _ = path(p, ang, length, 7, rnd, .1)
            stem(card, pts, (96, 88, 60), s * .008, s * .005)
            for k in range(1, len(pts)):
                a = math.atan2(pts[k][0] - pts[k - 1][0], -(pts[k][1] - pts[k - 1][1]))
                for side in (-1, 1):  # opposite pairs
                    draw_leaf(card, pts[k], a + side * rnd.uniform(.6, 1.0), s * rnd.uniform(.07, .09), s * rnd.uniform(.045, .055),
                              jitter(rnd, rnd.choice(greens)), rnd, rib=False, tip=1.1)
                if level < 2 and k in (2, 4):
                    twig(pts[k], ang + rnd.choice((-1, 1)) * rnd.uniform(.5, .8), length * .6, level + 1)

        twig((ox + s * .5, oy + s * .98), rnd.uniform(-.2, .2), s * .8, 0)
    return card.done(.5, size)


def twigs(size, rnd):
    """Fine bare twigs, forking up and out, with small buds; grey-brown."""
    card = Card(size)
    for i in range(4):
        ox, oy, s = card.cell(i)
        col = jitter(rnd, (78, 68, 58), .1)

        def fork(p, ang, length, w, level):
            pts, end = path(p, ang, length, 5, rnd, .12)
            stem(card, pts, col, w, w * .7)
            if level >= 4 or w < 1.2:
                card.ellipse(pts[-1], max(1.5, w * .9), (96, 70, 52), 200)  # bud
                return
            for k in (2, 5):
                if k < len(pts):
                    for side in ((-1, 1) if k == 5 else (rnd.choice((-1, 1)),)):
                        fork(pts[k], end + side * rnd.uniform(.35, .7), length * rnd.uniform(.5, .7), w * .65, level + 1)

        fork((ox + s * .5, oy + s * .99), rnd.uniform(-.1, .1), s * .45, s * .02, 0)
    return card.done(.85, size)


# --- grass blades and birch bark (opaque) ---
def grass_blade(size, rnd):
    """8 columns, one blade colour each; v (rows, bottom = root) from root to tip."""
    w, h = size // 4, size
    v = np.linspace(1, 0, h)[:, None]  # image row 0 is the tip
    roots = [(70, 78, 40), (62, 72, 36), (80, 82, 46), (58, 70, 34), (74, 80, 42), (88, 86, 52), (66, 76, 38), (96, 90, 58)]
    mids = [(62, 98, 40), (54, 90, 36), (70, 104, 44), (48, 84, 34), (66, 96, 40), (104, 108, 56), (58, 94, 38), (128, 118, 70)]
    tips = [(86, 116, 54), (76, 108, 48), (120, 124, 66), (70, 104, 46), (140, 130, 78), (150, 136, 84), (82, 112, 52), (168, 150, 98)]
    img = np.zeros((h, w, 3), np.float32)
    cw = w // 8
    for i in range(8):
        r, m, t = (np.array(c, np.float32) for c in (roots[i], mids[i], tips[i]))
        col = np.where(v < .5, r + (m - r) * (v / .5), m + (t - m) * ((v - .5) / .5))
        x = np.arange(cw)[None, :]
        vein = 1 + .12 * np.exp(-((x - cw / 2) / (cw * .08)) ** 2)  # light middle vein
        edge = .88 + .12 * np.sin(np.pi * (x + .5) / cw)
        img[:, i * cw:(i + 1) * cw] = col[:, None, :] * (vein * edge)[0][None, :, None]
    g = speckle(max(h, w), rnd.randrange(1 << 30), .6)[:h, :w]
    img *= (.92 + .16 * g)[..., None]
    rgba = np.concatenate([np.clip(img, 0, 255), np.full((h, w, 1), 255, np.float32)], -1).astype(np.uint8)
    hgt = np.clip(.5 + .3 * (g - .5), 0, 1)
    return rgba, hgt, np.full((h, w), .55, np.float32)


def birch_bark(size, rnd):
    """White birch: cream with grey blotches, dark horizontal lenticels, a few black marks."""
    n = size
    blot = soft_noise(n, rnd, n / 6)
    fine = speckle(n, rnd.randrange(1 << 30), 1.0)
    base = np.array([222, 218, 206], np.float32)
    col = base[None, None, :] * (.86 + .14 * blot[..., None]) * (.95 + .08 * fine[..., None])
    patch = np.clip((.4 - blot) / .12, 0, 1)  # soft grey patches
    col *= (1 - .12 * patch)[..., None]
    hgt = .6 + .1 * (fine - .5)
    img = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8))
    hm = Image.fromarray((np.clip(hgt, 0, 1) * 255).astype(np.uint8))
    dc, dh = ImageDraw.Draw(img), ImageDraw.Draw(hm)
    for _ in range(int(420 * (n / 1024) ** 2)):  # lenticels: thin dark dashes across the trunk
        x, y = rnd.uniform(0, n), rnd.uniform(0, n)
        ln, th = rnd.uniform(.01, .06) * n, max(1, rnd.uniform(.002, .006) * n)
        c = tuple(int(v) for v in jitter(rnd, (52, 46, 42), .2))
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                dc.line([(x + ox, y + oy), (x + ln + ox, y + oy + rnd.uniform(-1, 1))], fill=c, width=int(th))
                dh.line([(x + ox, y + oy), (x + ln + ox, y + oy)], fill=60, width=int(th))
    for _ in range(int(6 * (n / 1024) ** 2)):  # black chevron marks under old branches
        x, y = rnd.uniform(0, n), rnd.uniform(0, n)
        w = rnd.uniform(.05, .12) * n
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                dc.polygon([(x - w + ox, y + oy), (x + ox, y + w * .5 + oy), (x + w + ox, y + oy), (x + ox, y + w * .2 + oy)],
                           fill=(30, 28, 26))
    col = np.asarray(img, np.float32)
    hgt = np.asarray(hm, np.float32) / 255
    rgba = np.concatenate([col, np.full((n, n, 1), 255, np.float32)], -1).astype(np.uint8)
    return rgba, hgt, (.7 + .2 * (1 - hgt)).astype(np.float32)


def grass_clump(size, rnd):
    """Grass cards (side view), 2 x 2: kept lawn, overgrown, dry mix, coarse clump. Blades grow
    from the bottom edge of each cell; darker at the base."""
    card = Card(size)
    kinds = [  # (height range as part of the cell, share of dry blades, blade width px at 1x, count)
        ((.25, .55), .05, (2.2, 3.4), 230), ((.45, .95), .15, (2.0, 3.2), 200),
        ((.35, .8), .5, (2.0, 3.0), 200), ((.3, .75), .1, (3.0, 5.0), 120)]
    greens = [(80, 110, 46), (74, 104, 42), (90, 118, 50), (68, 98, 40), (98, 124, 54)]
    drys = [(150, 136, 82), (132, 118, 70), (166, 150, 96), (118, 104, 64)]
    for i in range(4):
        ox, oy, s = card.cell(i)
        (h0, h1), dry, (w0, w1), count = kinds[i]
        blades = [(rnd.uniform(.06, .22), True) for _ in range(160)] + [(None, False)] * count
        for short, is_thatch in blades:
            x = ox + rnd.uniform(.03, .97) * s
            ht = (short if is_thatch else rnd.uniform(h0, h1)) * s
            w = rnd.uniform(w0, w1) * SS * size / 1024
            lean = rnd.uniform(-.35, .35)
            col = rnd.choice(drys) if rnd.random() < dry else rnd.choice(greens)
            col = jitter(rnd, col, .12)
            pts_l, pts_r = [], []
            for k in range(7):
                t = k / 6
                bx = x + lean * ht * t * t
                by = oy + s - ht * t
                half = w / 2 * (1 - t) ** .8
                pts_l.append((bx - half, by))
                pts_r.append((bx + half, by))
            shade = [tuple(int(c * f) for c in col) for f in (.55, .8, 1.0, 1.12)]
            for k, c in enumerate(shade):  # four bands, root dark to tip light
                a, b = k * 6 // 4, (k + 1) * 6 // 4
                card.poly(pts_l[a:b + 1] + pts_r[a:b + 1][::-1], c, 120 + 30 * k)
    return card.done(.6, size)


def core_cell(size, rnd):
    """Opaque dark foliage (cell 0) for the inside of dense shrubs; the other cells are empty."""
    n = size // 2
    g = speckle(n, rnd.randrange(1 << 30), 1.2)
    blot = soft_noise(n, rnd, n / 10)
    base = np.array([26, 44, 22], np.float32)
    col = base[None, None, :] * (.7 + .6 * g[..., None]) * (.85 + .3 * blot[..., None])
    rgba = np.zeros((size, size, 4), np.uint8)
    rgba[:n, :n, :3] = np.clip(col, 0, 255).astype(np.uint8)
    rgba[:n, :n, 3] = 255
    h = np.zeros((size, size), np.float32)
    h[:n, :n] = .5 + .3 * (g - .5)
    r = np.ones((size, size), np.float32)
    r[:n, :n] = .8
    return rgba, h, r


ATLAS = [['FirSpray_LL', 'CedarSpray_LL', 'JuniperSpray_LL', 'RhodoLeaves_LL'],
         ['LaurelLeaves_LL', 'BoxwoodLeaves_LL', 'Twigs_LL', 'Core_LL']]  # PlantAtlas_LL layout


def atlas(made, size):
    """Join the card sets into one atlas (4 x 2 sets), so all plants share one leaf material."""
    out = []
    for k in range(3):
        out.append(np.concatenate([np.concatenate([made[a][k] for a in row], 1) for row in ATLAS], 0))
    return out


SETS = [  # key, id, maker, normal strength
    ('foliage', 'FirSpray_LL', fir_spray, 3),
    ('foliage', 'CedarSpray_LL', lambda n, r: scale_spray(n, r, [(48, 78, 30), (56, 86, 34), (44, 70, 28)]), 3),
    ('foliage', 'JuniperSpray_LL', lambda n, r: scale_spray(n, r, [(62, 92, 82), (56, 84, 74), (70, 98, 86)], .4, True), 3),
    ('foliage', 'RhodoLeaves_LL', rhodo_leaves, 4),
    ('foliage', 'LaurelLeaves_LL', laurel_leaves, 4),
    ('foliage', 'BoxwoodLeaves_LL', boxwood_leaves, 4),
    ('foliage', 'Twigs_LL', twigs, 3),
    ('grass_blade', 'GrassBlade_LL', grass_blade, 2),
    ('grass_card', 'GrassClump_LL', grass_clump, 2),
    ('bark', 'BirchBark_LL', birch_bark, 5),
]


def save(root, key, aid, rgba, height, rough, strength):
    d = os.path.join(root, key, aid)
    os.makedirs(d, exist_ok=True)
    Image.fromarray(rgba).save(f'{d}/{aid}_Color.png')
    normal_from_height(height, strength).save(f'{d}/{aid}_NormalGL.jpg', quality=92)
    Image.fromarray((np.clip(rough, 0, 1) * 255).astype(np.uint8)).save(f'{d}/{aid}_Roughness.jpg', quality=92)
    print('wrote', key, aid)


def main():
    root, n = sys.argv[1], arg('--size', 1024)
    made = {}
    for key, aid, make, strength in SETS:
        rnd = random.Random(f"{arg('--seed', 5)}:{aid}")
        made[aid] = make(n, rnd)
        save(root, key, aid, *made[aid], strength)
    made['Core_LL'] = core_cell(n, random.Random('core'))
    save(root, 'foliage', 'PlantAtlas_LL', *atlas(made, n), 3)


if __name__ == '__main__':
    main()
