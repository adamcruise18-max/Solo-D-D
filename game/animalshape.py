"""Shapes, colours and step pictures of the animals (design/animals.md). Pure Python and numpy, no
Blender: tested by game/test_animalshape.py, used by game/build_animals.py.

Every animal looks along +Y, its feet at z = 0. A four-legged animal is a set of round limbs that
build_animals.py melts into one skin. Each point of the skin follows its nearest bones, so one skin
gives every picture: stand, look, graze, growl, sit, dead, walk 0..7 and run 0..7. The game shows the
pictures one after the other (a flip book): one object and no skeleton for each animal."""
import numpy as np

PATHS = 'AnimalPaths'   # object name of the Recast path map (build_animals.py, animals.py)
STEPS = 8           # pictures in one walk or run cycle
FLAPS = 6           # pictures in one wing beat

# Lengths in metres. H: height of the back. L: shoulder to hip. r_*: radius of chest, waist, hip.
# neck: length, angle up (deg), radius at the body and at the head. head, snout: length and radius.
# ear: length, width, how far out (0 up, 1 to the side), lop (falls down). leg: radius at top, knee, foot.
# tail: length, radius, angle up (deg). paw: 'paw' or 'hoof'. stride: metres of one walk cycle.
Q = {
    'deer':    dict(H=.95, L=.72, r=(.19, .165, .175), neck=(.42, 58, .10, .065), head=(.10, .085), snout=(.17, .042), ear=(.17, .05, .75, 0), leg=(.075, .030, .021), tail=(.16, .035, -40), paw='hoof', stride=1.1),
    'fawn':    dict(H=.68, L=.48, r=(.125, .11, .118), neck=(.27, 60, .066, .046), head=(.080, .066), snout=(.11, .032), ear=(.135, .042, .75, 0), leg=(.052, .024, .017), tail=(.11, .026, -40), paw='hoof', stride=.8),
    'cow':     dict(H=1.38, L=1.25, r=(.37, .40, .35), neck=(.48, 16, .24, .16), head=(.20, .155), snout=(.29, .095), ear=(.19, .06, 1.0, .2), leg=(.15, .070, .055), tail=(.85, .028, -82), paw='hoof', stride=1.5),
    'dog':     dict(H=.60, L=.50, r=(.135, .105, .115), neck=(.20, 42, .085, .068), head=(.095, .078), snout=(.12, .036), ear=(.10, .045, .55, .8), leg=(.058, .027, .022), tail=(.34, .026, 25), paw='paw', stride=.8),
    'coyote':  dict(H=.60, L=.50, r=(.125, .100, .110), neck=(.21, 35, .085, .062), head=(.090, .070), snout=(.145, .028), ear=(.125, .042, .35, 0), leg=(.050, .022, .018), tail=(.36, .050, -55), paw='paw', stride=.85),
    'wolf':    dict(H=.82, L=.68, r=(.180, .145, .150), neck=(.27, 28, .135, .100), head=(.130, .100), snout=(.175, .043), ear=(.115, .050, .40, 0), leg=(.070, .032, .028), tail=(.46, .058, -60), paw='paw', stride=1.15),
    'cougar':  dict(H=.70, L=.78, r=(.150, .135, .150), neck=(.20, 22, .105, .085), head=(.110, .095), snout=(.070, .055), ear=(.060, .042, .55, 0), leg=(.080, .040, .038), tail=(.80, .034, -38), paw='paw', stride=1.1),
    'bear':    dict(H=.92, L=.82, r=(.290, .310, .310), neck=(.26, 10, .220, .165), head=(.170, .135), snout=(.160, .062), ear=(.085, .060, .60, 0), leg=(.130, .085, .070), tail=(.09, .050, -40), paw='paw', stride=1.1),
    'raccoon': dict(H=.32, L=.30, r=(.105, .125, .120), neck=(.08, 15, .080, .070), head=(.080, .068), snout=(.070, .025), ear=(.045, .030, .55, 0), leg=(.040, .022, .019), tail=(.28, .045, -15), paw='paw', stride=.45),
    'cat':     dict(H=.27, L=.27, r=(.065, .062, .064), neck=(.08, 38, .045, .040), head=(.052, .047), snout=(.028, .022), ear=(.045, .026, .40, 0), leg=(.028, .015, .013), tail=(.28, .014, 30), paw='paw', stride=.45),
    'rabbit':  dict(H=.17, L=.14, r=(.058, .068, .072), neck=(.05, 40, .040, .036), head=(.044, .036), snout=(.030, .022), ear=(.095, .018, .12, 0), leg=(.026, .014, .012), tail=(.035, .024, 30), paw='paw', stride=.40),
}
B = {  # birds: body length and radius, neck, head, beak length, leg, wing span (one side) and depth
    'crow':  dict(body=(.30, .075), neck=(.05, 40, .040), head=.036, beak=(.060, .012), leg=(.09, .006), wing=(.44, .15), stride=.25),
    'goose': dict(body=(.60, .150), neck=(.36, 72, .040), head=.048, beak=(.065, .018), leg=(.17, .012), wing=(.78, .26), stride=.45),
}

# Colours (linear RGB). top, side, belly, leg, face (snout), ear, tail tip; extra marks in paint().
def _c(*a):
    return tuple((x / 255.0) ** 1.5 for x in a)


COATS = {
    'deer':    [dict(top=_c(62, 44, 30), side=_c(80, 58, 40), belly=_c(150, 132, 110), leg=_c(74, 54, 38), face=_c(48, 36, 28), ear=_c(86, 66, 50), tip=_c(16, 13, 12))],
    'fawn':    [dict(top=_c(78, 52, 32), side=_c(98, 68, 44), belly=_c(160, 142, 118), leg=_c(90, 64, 44), face=_c(60, 44, 34), ear=_c(100, 74, 54), tip=_c(24, 18, 15))],
    'cow':     [dict(top=_c(62, 25, 12), side=_c(70, 29, 14), belly=_c(168, 156, 140), leg=_c(74, 32, 17), face=_c(178, 166, 150), ear=_c(66, 28, 14), tip=_c(160, 148, 130), whiteface=1)],
    'dog':     [dict(top=_c(92, 58, 26), side=_c(112, 74, 36), belly=_c(150, 118, 76), leg=_c(120, 84, 46), face=_c(56, 38, 24), ear=_c(66, 40, 20), tip=_c(120, 84, 46)),
                dict(top=_c(13, 12, 12), side=_c(18, 16, 15), belly=_c(96, 62, 34), leg=_c(92, 56, 28), face=_c(80, 50, 27), ear=_c(12, 11, 11), tip=_c(13, 12, 12)),
                dict(top=_c(74, 70, 66), side=_c(104, 100, 94), belly=_c(160, 154, 144), leg=_c(150, 142, 132), face=_c(120, 114, 106), ear=_c(40, 37, 35), tip=_c(170, 164, 156)),
                dict(top=_c(48, 28, 15), side=_c(58, 35, 19), belly=_c(74, 48, 28), leg=_c(58, 36, 20), face=_c(36, 23, 14), ear=_c(36, 21, 12), tip=_c(50, 30, 17))],
    'coyote':  [dict(top=_c(60, 52, 42), side=_c(108, 90, 66), belly=_c(158, 142, 116), leg=_c(118, 84, 52), face=_c(100, 72, 46), ear=_c(104, 66, 38), tip=_c(18, 16, 14))],
    'wolf':    [dict(top=_c(50, 47, 43), side=_c(100, 94, 84), belly=_c(150, 142, 128), leg=_c(134, 124, 106), face=_c(128, 116, 98), ear=_c(66, 58, 48), tip=_c(20, 18, 17)),
                dict(top=_c(16, 15, 15), side=_c(28, 26, 25), belly=_c(50, 46, 43), leg=_c(34, 31, 29), face=_c(46, 42, 39), ear=_c(17, 16, 15), tip=_c(12, 11, 11))],
    'cougar':  [dict(top=_c(104, 70, 40), side=_c(126, 88, 54), belly=_c(170, 146, 114), leg=_c(126, 90, 56), face=_c(160, 136, 108), ear=_c(48, 34, 24), tip=_c(26, 19, 15))],
    'bear':    [dict(top=_c(11, 10, 10), side=_c(14, 12, 12), belly=_c(15, 13, 12), leg=_c(12, 11, 10), face=_c(84, 58, 36), ear=_c(12, 11, 10), tip=_c(11, 10, 10))],
    'raccoon': [dict(top=_c(52, 49, 45), side=_c(82, 78, 71), belly=_c(120, 114, 102), leg=_c(38, 35, 32), face=_c(150, 144, 134), ear=_c(120, 115, 106), tip=_c(14, 13, 12), mask=1, rings=1)],
    'cat':     [dict(top=_c(58, 52, 44), side=_c(88, 80, 66), belly=_c(130, 120, 102), leg=_c(92, 84, 70), face=_c(134, 124, 108), ear=_c(62, 55, 47), tip=_c(22, 19, 17), stripes=1),
                dict(top=_c(14, 13, 13), side=_c(17, 16, 15), belly=_c(24, 22, 21), leg=_c(16, 15, 15), face=_c(20, 19, 18), ear=_c(14, 13, 13), tip=_c(14, 13, 13)),
                dict(top=_c(138, 72, 26), side=_c(158, 92, 42), belly=_c(186, 154, 116), leg=_c(164, 104, 56), face=_c(184, 150, 112), ear=_c(142, 78, 34), tip=_c(140, 74, 28), stripes=1)],
    'rabbit':  [dict(top=_c(66, 52, 38), side=_c(92, 76, 58), belly=_c(158, 148, 132), leg=_c(100, 82, 62), face=_c(96, 80, 62), ear=_c(80, 62, 46), tip=_c(178, 172, 162)),
                dict(top=_c(44, 36, 28), side=_c(66, 54, 42), belly=_c(140, 130, 114), leg=_c(74, 60, 47), face=_c(70, 58, 45), ear=_c(54, 43, 33), tip=_c(170, 164, 154))],
    'crow':    [dict(top=_c(9, 9, 12), side=_c(11, 11, 14), belly=_c(13, 13, 15), leg=_c(10, 10, 10), face=_c(9, 9, 11), wing=_c(8, 8, 11), tip=_c(7, 7, 9))],
    'goose':   [dict(top=_c(66, 54, 42), side=_c(86, 72, 57), belly=_c(150, 138, 120), leg=_c(13, 12, 11), face=_c(10, 10, 10), wing=_c(60, 49, 38), tip=_c(11, 10, 10), cheek=1)],
}
MODEL = {'wild_dog': 'dog'}      # these kinds use the model of another kind


def rot(p, o, a):
    """Points p turned by angle a (radians) in the y-z plane round o. a > 0: a foot goes forward."""
    c, s = np.cos(a), np.sin(a)
    q = np.array(p, float) - o
    out = q.copy()
    out[..., 1] = q[..., 1] * c - q[..., 2] * s
    out[..., 2] = q[..., 1] * s + q[..., 2] * c
    return out + o


def bones(kind):
    """{bone: (from, to, radius from, radius to, parent)} of a four-legged animal at rest."""
    s = Q[kind]
    H, L = s['H'], s['L']
    rc, rw, rh = s['r']
    out = {}
    chest, waist, hip = np.array([0, L * .42, H - rc]), np.array([0, 0, H - rw * .98]), np.array([0, -L * .42, H - rh])
    out['chest'] = (waist, chest, rw, rc, None)
    out['hip'] = (waist, hip, rw, rh, None)
    nl, na, nr1, nr2 = s['neck']
    na = np.radians(na)
    n0 = chest + [0, rc * .35, rc * .30]
    n1 = n0 + (nl + rc * .35) * np.array([0, np.cos(na), np.sin(na)])
    out['neck'] = (n0, n1, nr1, nr2, 'chest')
    hl, hr = s['head']
    h1 = n1 + [0, hl * .8, hl * .10]
    out['head'] = (n1, h1, hr * .92, hr, 'neck')
    sl, sr = s['snout']
    out['snout'] = (h1, h1 + np.array([0, sl, -sl * .34]), hr * .62, sr, 'head')
    r1, r2, r3 = s['leg']
    for side, sx in (('l', -1), ('r', 1)):
        w = rc * .58
        a = np.array([sx * w * .8, L * .42, H - rc * 1.15])
        b = np.array([sx * w, L * .42 - H * .05, H * .50])
        c = np.array([sx * w, L * .42 - H * .01, H * .24])
        d = np.array([sx * w, L * .42 + H * .005, r3])
        out['f1' + side] = (a, b, r1 * 1.15, r1 * .72, 'chest')
        out['f2' + side] = (b, c, r1 * .70, r2, 'f1' + side)
        out['f3' + side] = (c, d, r2, r3, 'f2' + side)
        w = rh * .55
        a = np.array([sx * w * .8, -L * .40, H - rh * 1.05])
        b = np.array([sx * w, -L * .40 + H * .09, H * .52])
        c = np.array([sx * w, -L * .40 - H * .11, H * .29])
        d = np.array([sx * w, -L * .40 - H * .06, r3])
        out['h1' + side] = (a, b, r1 * 1.55, r1 * .92, 'hip')
        out['h2' + side] = (b, c, r1 * .85, r2, 'h1' + side)
        out['h3' + side] = (c, d, r2, r3, 'h2' + side)
    tl, tr, ta = s['tail']
    ta = np.radians(ta)
    t0 = hip + [0, -rh * .80, rh * .50]
    t1 = t0 + tl * .5 * np.array([0, -np.cos(ta), np.sin(ta)])
    out['tail'] = (t0, t1, tr * .8, tr, 'hip')
    out['tail2'] = (t1, t0 + tl * np.array([0, -np.cos(ta), np.sin(ta)]) + [0, -.0, 0 if ta < 0 else tl * .12], tr, tr * .45, 'tail')
    return out


def limb(p, q, r1, r2, n=14, k=4, squash=None):
    """A closed round limb from p to q: (verts, faces)."""
    p, q = np.asarray(p, float), np.asarray(q, float)
    d = q - p
    ln = np.linalg.norm(d)
    d = d / ln if ln > 1e-9 else np.array([0, 1, 0.])
    u = np.cross(d, [1, 0, 0] if abs(d[0]) < .9 else [0, 1, 0])
    u /= np.linalg.norm(u)
    v = np.cross(d, u)
    rings = [(p - d * r1 * np.cos(t), r1 * np.sin(t)) for t in np.linspace(0, np.pi / 2, k + 1)[1:]]
    rings += [(p + (q - p) * t, r1 + (r2 - r1) * t) for t in (.33, .66)]
    rings += [(q + d * r2 * np.sin(t), r2 * np.cos(t)) for t in np.linspace(0, np.pi / 2, k + 1)[:-1]]
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    vs = [p - d * r1]
    for c, r in rings:
        for t in a:
            vs.append(c + r * (np.cos(t) * u + np.sin(t) * v))
    vs.append(q + d * r2)
    vs = np.array(vs)
    if squash is not None:      # narrower in x than high
        vs[:, 0] = vs[:, 0] * squash + (1 - squash) * p[0]
    fs = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
    m = len(rings)
    for j in range(m - 1):
        for i in range(n):
            i2 = (i + 1) % n
            fs.append((1 + j * n + i, 1 + j * n + i2, 1 + (j + 1) * n + i2, 1 + (j + 1) * n + i))
    fs += [(len(vs) - 1, 1 + (m - 1) * n + i, 1 + (m - 1) * n + (i + 1) % n) for i in range(n)]
    return vs, fs


def join(parts):
    vs, fs, o = [], [], 0
    for v, f in parts:
        vs.append(v)
        fs += [tuple(i + o for i in t) for t in f]
        o += len(v)
    return np.concatenate(vs), fs


def body_parts(kind):
    """Round limbs that become the skin."""
    s, bs = Q[kind], bones(kind)
    out = []
    for name, (a, b, r1, r2, _) in bs.items():
        out.append(limb(a, b, r1, r2, squash=.86 if name in ('chest', 'hip', 'neck') else None))
        if name[:2] in ('f3', 'h3'):    # the foot
            f = s['leg'][2]
            out.append(limb(b + [0, -f * .2, f * .25], b + [0, f * (1.5 if s['paw'] == 'paw' else .9), f * .02 - f * .1], f * 1.12, f * (.95 if s['paw'] == 'paw' else .8)))
    # a deep chest and a shoulder, so the front does not look like a tube
    c = bs['chest'][1]
    rc = s['r'][0]
    out.append(limb(c + [0, -rc * .3, -rc * .22], c + [0, rc * .30, -rc * .12], rc * .92, rc * .72, squash=.8))
    return out


def details(kind):
    """Ears, eyes and nose: {name: (verts, faces, bone, colour key)}. They stay sharp."""
    s, bs = Q[kind], bones(kind)
    h0, h1 = bs['head'][0], bs['head'][1]
    hr = s['head'][1]
    el, ew, out_, lop = s['ear']
    res = {}
    for side, sx in (('l', -1), ('r', 1)):
        base = h1 + np.array([sx * hr * .62, -hr * .45, hr * .62])
        up = np.array([sx * out_, -.15, 1 - .45 * out_])
        up /= np.linalg.norm(up)
        across = np.cross(up, [0, 1, 0])
        across /= np.linalg.norm(across)
        front = np.cross(across, up) * (1 if np.cross(across, up)[1] > 0 else -1)
        vs, n, m = [], 8, 6
        for j in range(m):
            t = j / (m - 1)
            w = ew * (np.sin(np.pi * (.28 + .72 * t)) ** .8 if t < 1 else .02) * (1 if el > .06 else 1.1)
            c = base + up * el * t - up * hr * .25 * (1 - t)
            if lop:                      # the ear folds over
                c = c + np.array([sx * el * .35 * lop * t, el * .25 * lop * t, -el * 1.1 * lop * t * t])
            for i in range(n):
                q = 2 * np.pi * i / n
                vs.append(c + across * w * np.cos(q) + front * (w * .22 * np.sin(q) - w * .35 * (1 - np.cos(q) ** 2)))
        vs = np.array(vs)
        fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)]
        fs += [tuple(range(n))[::-1], tuple((m - 1) * n + i for i in range(n))]
        res['ear' + side] = (vs, fs, 'head', 'ear')
        eye = h1 + np.array([sx * hr * (.60 if s['paw'] == 'paw' else .80), hr * (.62 if s['paw'] == 'paw' else .30), hr * .28])
        v, f = limb(eye - [0, .001, 0], eye + [0, .001, 0], hr * .155, hr * .155, n=8, k=2)
        res['eye' + side] = (v, f, 'head', 'eye')
    sn = bs['snout'][1]
    sr = s['snout'][1]
    v, f = limb(sn + [0, sr * .55, sr * .40], sn + [0, sr * .80, sr * .30], sr * .52, sr * .42, n=8, k=2)
    res['nose'] = (v, f, 'head', 'nose')
    return res


def weights(kind, pts):
    """How much each point follows each bone: (names, array points x bones)."""
    bs = bones(kind)
    names = list(bs)
    d = np.empty((len(pts), len(names)))
    for j, n in enumerate(names):
        a, b, r1, r2, _ = bs[n]
        ab = b - a
        t = np.clip(((pts - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
        r = r1 + (r2 - r1) * t
        d[:, j] = np.linalg.norm(pts - (a + t[:, None] * ab), axis=1) / r
        if n[0] in 'fh' and n[1] in '123':      # a leg does not pull the skin of the other side
            d[:, j] += 4 * (pts[:, 0] * (1 if n[-1] == 'r' else -1) < -r1 * .1)
    w = np.exp(-4.0 * np.maximum(d - d.min(axis=1, keepdims=True), 0) ** 1.0)
    w[w < .05] = 0
    return names, w / w.sum(axis=1, keepdims=True)


def _leg_angles(t, A, bend, duty, front):
    """Hip, knee and foot angle at time t (0..1) of a step: on the ground, then up and forward."""
    t %= 1.0
    if t < duty:
        a, k = A * (1 - 2 * t / duty), 0.0
    else:
        u = (t - duty) / (1 - duty)
        a, k = A * (-np.cos(np.pi * u)), np.sin(np.pi * u) * bend
    return (a, -k * .45, -k) if front else (a + k * .35, -k, k * .75)


def pose_angles(kind, pose, i=0):
    """{bone: angle} and the pitch of the body for one picture."""
    A = {}
    pitch = 0.0
    legs = {}
    paw = Q[kind]['paw'] == 'paw'
    if pose == 'walk':
        t = i / STEPS
        for n, ph, fr in (('hl', 0, 0), ('fl', .25, 1), ('hr', .5, 0), ('fr', .75, 1)):
            legs[n] = _leg_angles(t + ph, .34, .75, .62, fr)
        A['neck'] = -.10 + .05 * np.sin(4 * np.pi * t)
        A['head'] = .08
        A['tail'] = .08 * np.sin(2 * np.pi * t)
    elif pose == 'run':
        t = i / STEPS
        for n, ph, fr in (('hl', 0, 0), ('hr', .08, 0), ('fl', .48, 1), ('fr', .58, 1)):
            legs[n] = _leg_angles(t + ph, .78, 1.35, .38, fr)
        pitch = .09 * np.sin(2 * np.pi * (t + .15))
        A['neck'] = -.28 - .6 * pitch
        A['head'] = .24
        A['tail'] = -.35 if Q[kind]['tail'][2] < 0 else .1
    elif pose == 'graze':
        A['neck'], A['head'], pitch = -1.0, .15, -.10
        legs['fl'] = (.10, 0, 0)
        legs['fr'] = (-.16, 0, 0)
    elif pose == 'look':
        A['neck'], A['head'] = .16, -.14
    elif pose == 'growl':
        A['neck'], A['head'], pitch = -.50, .46, -.07
        A['tail'] = .25
        legs['fl'] = legs['fr'] = (.12, -.10, 0)
    elif pose == 'sit' and paw:
        pitch = .62
        A['neck'], A['head'] = -.22, -.34
        for k in 'lr':
            legs['h' + k] = (.75, -1.45, .95)
            legs['f' + k] = (-.62, 0, 0)
        A['tail'] = -.9 if Q[kind]['tail'][2] > 0 else -.1
    elif pose == 'dead':
        A['neck'], A['head'] = -.45, .2
        legs = {'fl': (.25, -.15, -.2), 'fr': (.05, -.3, -.3), 'hl': (-.2, -.1, .1), 'hr': (-.05, -.25, .2)}
    for n, (a, b, c) in legs.items():
        A[n[0] + '1' + n[1]], A[n[0] + '2' + n[1]], A[n[0] + '3' + n[1]] = a, b, c
    return A, pitch


def frames_of(kind, pose, i=0):
    """{bone: (list of (origin, angle) to do in order)} : the turns of the bone and its parents."""
    bs = bones(kind)
    A, pitch = pose_angles(kind, pose, i)
    out = {}
    for n in bs:
        chain, k = [], n
        while k:
            chain.append((bs[k][0], A.get(k, 0.0)))
            k = bs[k][4]
        out[n] = chain + [(bs['hip'][1], pitch)]
    return out


def deform(kind, pts, names, w, pose, i=0):
    """The points in one picture, feet on the ground."""
    fr = frames_of(kind, pose, i)
    out = np.zeros_like(pts)
    for j, n in enumerate(names):
        q = pts
        for o, a in fr[n]:
            if a:
                q = rot(q, o, a)
        out += w[:, j:j + 1] * q
    if pose == 'dead':          # on its side
        out = np.stack([out[:, 2] - Q[kind]['H'] * .5, out[:, 1], -out[:, 0]], axis=1)
    out[:, 2] -= out[:, 2].min()
    return out


def _noise(p, f, seed=0):
    """Soft noise 0..1 (sums of sines: the same on every computer)."""
    r = np.random.RandomState(seed)
    v = np.zeros(len(p))
    for _ in range(7):
        k = r.normal(size=3) * f
        v += np.sin(p @ k + r.uniform(0, 6.28))
    return np.clip(.5 + v / 7, 0, 1)


def paint(kind, coat, pts, nrm, names, w):
    """Colour of each skin point at rest."""
    c = {k: np.array(v) for k, v in COATS[kind][coat].items() if isinstance(v, tuple)}
    s, bs = Q[kind], bones(kind)
    H = s['H']
    W = {n: w[:, j] for j, n in enumerate(names)}
    sm = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
    n1 = _noise(pts, 9 / H, 1)
    up = nrm[:, 2] + (n1 - .5) * .35
    col = c['side'] + (c['top'] - c['side']) * sm(up, .25, .85)[:, None]
    col = col + (c['belly'] - col) * sm(-up, .25, .75)[:, None]
    leg = sum(W[n] for n in names if n[0] in 'fh' and n[1] in '23')
    col = col + (c['leg'] - col) * np.clip(leg, 0, 1)[:, None]
    sn = sm(W['snout'], .3, .8)
    col = col + (c['face'] - col) * sn[:, None]
    tail = sm(W['tail2'], .4, .9) * sm(-(pts[:, 1]), -(bs['tail2'][0][1]), -(bs['tail2'][1][1]) if abs(bs['tail2'][1][1] - bs['tail2'][0][1]) > .02 else -(bs['tail2'][0][1]) + .02)
    if abs(bs['tail2'][1][1] - bs['tail2'][0][1]) < .25 * s['tail'][0]:     # a tail that hangs
        tail = sm(W['tail2'], .4, .9) * sm(-pts[:, 2], -bs['tail2'][0][2], -bs['tail2'][1][2])
    col = col + (c['tip'] - col) * tail[:, None]
    m = COATS[kind][coat]
    if m.get('whiteface'):
        f = np.clip(W['head'] + W['snout'], 0, 1)
        col = col + (c['face'] - col) * sm(f + (n1 - .5) * .3, .45, .6)[:, None]
        sock = sm(-pts[:, 2] + (n1 - .5) * .15, -.36, -.28) * leg
        col = col + (c['belly'] - col) * sock[:, None]
    if m.get('mask'):
        h1 = bs['head'][1]
        z = np.abs(pts[:, 2] - (h1[2] + .008)) / .020
        band = np.exp(-z ** 2) * sm(pts[:, 1], h1[1] - .01, h1[1] + .03) * (np.abs(pts[:, 0]) > .012)
        col = col + (np.array(_c(12, 11, 10)) - col) * np.clip(band, 0, 1)[:, None]
    if m.get('rings'):
        t = (W['tail'] + W['tail2'])
        q = np.sin((pts[:, 1]) * 2 * np.pi / .062) > .1
        col = np.where((q & (t > .6))[:, None], np.array(_c(16, 15, 14)), col)
    if m.get('stripes'):
        q = np.sin(pts[:, 1] * 2 * np.pi / .034 + (n1 - .5) * 5) * .5 + .5
        k = sm(q, .55, .9) * sm(nrm[:, 2], -.5, .3) * (1 - sn) * .6
        col = col * (1 - .62 * k[:, None])
    if s['paw'] == 'hoof':
        hoof = pts[:, 2] < s['leg'][2] * 1.5
        col[hoof] = np.array(_c(18, 15, 13))
    if kind == 'deer' or kind == 'fawn':        # white throat
        h0 = bs['neck'][1]
        t = np.exp(-(np.linalg.norm(pts - (h0 + [0, .03, -.07]), axis=1) / (.075 * H)) ** 2)
        col = col + (np.array(_c(170, 160, 146)) - col) * np.clip(t, 0, 1)[:, None]
    col = col * (.86 + .28 * _noise(pts, 26 / H, 2))[:, None]
    return np.clip(col, 0, 1)


PART = {'eye': _c(6, 5, 5), 'nose': _c(9, 8, 8)}


def part_colour(kind, coat, key):
    c = COATS[kind][coat]
    return np.array(PART.get(key) or c.get(key) or c['side'])


# ---------- birds ----------
def bird(kind, pose, i=0):
    """[(verts, faces, colour key)] of a bird in one picture: stand, look, graze (pecks), fly, dead."""
    s = B[kind]
    bl, br = s['body']
    fly = pose == 'fly'
    leg = s['leg'][0]
    tilt = 0.0 if fly else (.42 if kind == 'crow' else .16)
    z = 0.0 if fly else leg + br * .8
    f, r = bl * .5 - br * .6, br
    ax = lambda t, up=0.0: np.array([0, t * np.cos(tilt) - up * np.sin(tilt), z + t * np.sin(tilt) + up * np.cos(tilt)])
    parts = [limb(ax(-f), ax(f), r * .72, r * .92, n=12) + ('side',), limb(ax(-f * .9, -r * .25), ax(f * .8, -r * .22), r * .6, r * .8, n=12) + ('belly',)]
    # tail
    t0, t1 = ax(-f - r * .3), ax(-f - r * .3 - bl * .42)
    tw = r * .8
    parts.append((np.array([t0 + [-tw * .4, 0, 0], t0 + [tw * .4, 0, 0], t1 + [tw, 0, 0], t1 + [-tw, 0, 0]] +
                           [t0 + [-tw * .4, 0, .012], t0 + [tw * .4, 0, .012], t1 + [tw, 0, .006], t1 + [-tw, 0, .006]]),
                  [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'tip'))
    nl, na, nr = s['neck']
    na = np.radians(8 if fly else (-58 if pose == 'graze' else na + (10 if pose == 'look' else 0)))
    n0 = ax(f * .95, r * .35)
    n1 = n0 + (nl + r * .4) * np.array([0, np.cos(na), np.sin(na)])
    parts.append(limb(n0, n1, nr * 1.25, nr, n=10) + ('face',))
    hd = n1 + [0, s['head'] * .5, s['head'] * .1]
    parts.append(limb(n1, hd, s['head'], s['head'] * .92, n=10) + ('face',))
    if COATS[kind][0].get('cheek'):
        for sx in (-1, 1):
            q = hd + [sx * s['head'] * .55, -s['head'] * .45, -s['head'] * .35]
            parts.append(limb(q, q + [0, .004, .03], s['head'] * .52, s['head'] * .38, n=8, k=2) + ('belly',))
    for sx in (-1, 1):
        q = hd + [sx * s['head'] * .78, s['head'] * .35, s['head'] * .25]
        parts.append(limb(q, q + [0, .002, 0], s['head'] * .17, s['head'] * .17, n=6, k=2) + ('eye',))
    kl, kr = s['beak']
    k0 = hd + [0, s['head'] * .6, -s['head'] * .1]
    down = -.5 if pose == 'graze' else -.12
    parts.append(limb(k0, k0 + [0, kl, kl * down], kr * 1.3, kr * .35, n=8, k=2) + ('leg',))
    lr = s['leg'][1]
    for sx in (-1, 1):
        a = ax(-f * .1, -r * .6) + [sx * r * .45, 0, 0]
        if fly:
            parts.append(limb(a, a + [0, -leg * 1.2, .01], lr, lr, n=6, k=2) + ('leg',))
        else:
            e = np.array([a[0], a[1] + .01, lr])
            parts.append(limb(a, e, lr * 1.3, lr, n=6, k=2) + ('leg',))
            parts.append(limb(e, e + [0, leg * .38, 0], lr * 1.6, lr, n=6, k=2) + ('leg',))
    span, dep = s['wing']
    if fly:
        q = 2 * np.pi * i / FLAPS
        a1, a2 = .55 * np.sin(q) + .12, .75 * np.sin(q - .9)
        for sx in (-1, 1):
            root = ax(f * .25, r * .45) + [sx * r * .6, 0, 0]
            m = root + span * .42 * np.array([sx * np.cos(a1), .06, np.sin(a1)])
            e = m + span * .58 * np.array([sx * np.cos(a1 * .4 + a2), -.10, np.sin(a1 * .4 + a2)])
            up = []
            for c, d0, d1 in ((root, dep * .45, dep * .75), (m, dep * .50, dep * .80), (m + (e - m) * .6, dep * .28, dep * .72), (e, .01, dep * .45)):
                up += [c + [0, d0, 0], c + [0, -d1, -.012]]
            up = np.array(up)
            vs = np.concatenate([up, up - [0, 0, .010]])
            fs = []
            for j in range(3):
                t = [2 * j, 2 * j + 2, 2 * j + 3, 2 * j + 1]
                fs += [tuple(t if sx > 0 else t[::-1]), tuple(x + 8 for x in (t[::-1] if sx > 0 else t))]
            fs += [(0, 1, 9, 8), (6, 14, 15, 7)] + [(2 * j, 8 + 2 * j, 10 + 2 * j, 2 * j + 2) for j in range(3)] + [(2 * j + 1, 2 * j + 3, 11 + 2 * j, 9 + 2 * j) for j in range(3)]
            parts.append((vs, fs, 'wing'))
    else:
        for sx in (-1, 1):      # folded wings
            a, b = ax(f * .75, r * .18) + [sx * r * .62, 0, 0], ax(-f * 1.35, r * .28) + [sx * r * .32, 0, 0]
            v, fc = limb(a, b, r * .62, r * .30, n=10)
            parts.append((np.array([a + (p - a) * [.55, 1, 1] for p in v]), fc, 'wing'))
    out = []
    for v, fc, key in parts:
        v = np.asarray(v, float)
        if pose == 'dead':
            v = np.stack([v[:, 2] - z, v[:, 1], -v[:, 0]], axis=1)
        out.append([v, fc, key])
    if not fly:
        low = min(v[:, 2].min() for v, _, _ in out)
        for o in out:
            o[0][:, 2] -= low
    return out


def pictures(kind):
    """[(pose, i)] of every picture of this model."""
    if kind in B:
        return [(p, 0) for p in ('stand', 'look', 'graze', 'dead')] + [('walk', 0)] + [('fly', i) for i in range(FLAPS)]
    return [(p, 0) for p in ('stand', 'look', 'graze', 'growl', 'sit', 'dead')] + \
           [(p, i) for p in ('walk', 'run') for i in range(STEPS)]


def model(kind):
    return MODEL.get(kind, kind)


def mesh_name(kind, coat, pose, frame=0.0):
    """Name of the mesh for a kind, a coat and a picture (Animal.picture())."""
    k = model(kind)
    n = {'walk': 1 if k in B else STEPS, 'run': STEPS, 'fly': FLAPS}.get(pose, 1)
    if k in B and pose not in ('stand', 'look', 'graze', 'dead', 'walk', 'fly'):
        pose, n = 'stand', 1
    if k not in B and pose == 'fly':
        pose, n = 'stand', 1
    return 'An_%s%d_%s_%d' % (k, coat % len(COATS[k]), pose, int(frame * n) % n)


def stride(kind):
    k = model(kind)
    return (B if k in B else Q)[k]['stride']
