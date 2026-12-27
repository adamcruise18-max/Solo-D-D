"""Checks of game/hands.py: python game/test_hands.py"""
import numpy as np

import hands

EYE = np.array([1.0, 2, 1.65])
# eye frame at yaw 0, level: right = x, up = z, back = -y
LEVEL = np.array([[1.0, 0, 0], [0, 0, -1], [0, 1, 0]])


def look(yaw, pitch):
    c, s, a, b = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]) @ LEVEL @ np.array([[1, 0, 0], [0, a, -b], [0, b, a]])


# every size gives a real rotation, and the thing is in front of the body and below the look line
for size, kg, hold in (((.1, .1, .1), 1, None), ((1.0, .06, .2), 3, None), ((.06, .9, .06), 1, None), ((.2, .05, .02), .1, '-x z'),
                       ((.5, .5, 1.0), 6, None), ((.1, .1, .3), 1, None), ((.3, .3, 1.6), 3, None)):
    p = hands.pose(size, kg, hold)
    assert np.allclose(p[2] @ p[2].T, np.eye(3)) and np.linalg.det(p[2]) > .99, (size, p)
    for yaw in (0, 1.2, -2.5):
        for pitch in (-1.5, -.6, 0, .7, 1.5):
            c, r = hands.place(p, EYE, look(yaw, pitch))
            assert np.allclose(r @ r.T, np.eye(3)) and np.linalg.det(r) > .99
    c, r = hands.place(p, EYE, LEVEL)
    assert c[1] - EYE[1] > .45 and c[2] < EYE[2] - .1, (size, c)

# a long thing points forward, at the right side; a bottle and a chair stand upright
c, r = hands.place(hands.pose((1.0, .06, .2), 3), EYE, LEVEL)
assert np.allclose(r[:, 0], (0, 1, 0)) and c[0] > EYE[0] + .2
c, r = hands.place(hands.pose((.08, .08, .3), .5), EYE, LEVEL)
assert np.allclose(r, np.eye(3)) and c[0] > EYE[0] + .2
c, r = hands.place(hands.pose((.5, .5, 1.0), 8), EYE, look(0, -.6))
assert np.allclose(r[2], (0, 0, 1)) and abs(c[0] - EYE[0]) < 1e-6
# '-x z': the thing's -x points forward and its z up
c, r = hands.place(hands.pose((.2, .05, .02), .1, '-x z'), EYE, LEVEL)
assert np.allclose(r[:, 0], (0, -1, 0)) and np.allclose(r[:, 2], (0, 0, 1))

# spin() turns any orientation into any other
rng = np.random.default_rng(1)
for _ in range(50):
    a, b = (np.linalg.qr(rng.normal(size=(3, 3)))[0] for _ in range(2))
    a, b = a * np.linalg.det(a), b * np.linalg.det(b)
    for _ in range(40):
        v = hands.spin(a, b) * .3
        t = np.linalg.norm(v)
        if t < 1e-9:
            break
        k = v / t; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
        a = (np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K) @ a
    assert np.allclose(a, b, atol=1e-3)
assert np.allclose(np.linalg.norm(hands.spin(np.eye(3), np.diag([1.0, -1, -1]))), np.pi)
print('hands ok')
