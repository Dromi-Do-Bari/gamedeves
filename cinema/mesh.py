"""Geometry for the harbour sequence. World is Y up, forward is -Z."""

from math import cos, pi, sin

import numpy as np
from scipy.interpolate import PchipInterpolator


def nrm(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-8)


def roll(a):
    s, c = sin(a), cos(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def pitch(a):
    s, c = sin(a), cos(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def yaw(a):
    s, c = sin(a), cos(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def mat4(xyz=(0, 0, 0), R=np.eye(3)):
    m = np.eye(4)
    m[:3, :3] = R
    m[:3, 3] = xyz
    return m


class Model:
    def __init__(self):
        self.data = []
        self.lights = []

    def add(self, p, n, c, m, uv=None):
        a = np.empty((len(p), 12), np.float32)
        a[:, :3] = p
        a[:, 3:6] = n
        a[:, 6:9] = c
        a[:, 9] = m
        a[:, 10:] = 0 if uv is None else uv
        self.data.append(a)

    def quad(self, v, c, m=0, n=None):
        p = np.asarray(v, dtype=float)
        idx = [0, 1, 2, 0, 2, 3]
        if n is None:
            n = nrm(np.cross(p[1] - p[0], p[2] - p[0]))
        self.add(p[idx], n, c, m, np.array([[0, 0], [1, 0], [1, 1], [0, 1]])[idx])

    def box(self, p, size, c, m=0, R=None):
        b = cube * np.array(size)
        self.add(
            (b if R is None else b @ R.T) + p, normals if R is None else normals @ R.T, c, m, uvs
        )

    def bar(self, p, q, d, c, m=0):
        a = np.array(p)
        b = np.array(q)
        v = nrm(b - a)
        u = nrm(np.cross(v, [0, 1, 0] if abs(v[1]) < 0.95 else [1, 0, 0]))
        self.box(
            (a + b) * 0.5, (d, d, np.linalg.norm(a - b)), c, m, np.stack((u, np.cross(v, u), v), 1)
        )

    def light(self, p, c, size, style=0):
        self.lights.append((p, c, size, style))

    def lathe(self, p, profile, c, m=0, N=48):
        theta = np.arange(N + 1) * pi * 2 / N
        X = np.cos(theta)
        Y = np.sin(theta)
        for (r, z), (s, w) in zip(profile, profile[1:]):
            p1 = np.stack([r * X, r * Y, 0 * Y + z], 1)
            p2 = np.stack([s * X, s * Y, 0 * Y + w], 1)
            n = nrm(np.stack([(w - z) * X, (w - z) * Y, 0 * X + (r - s)], 1))
            ns = n[np.arange(N)[:, None] + [0, 1, 1, 0, 1, 0]].reshape(-1, 3)
            v = np.stack([p1[:-1], p1[1:], p2[1:], p1[:-1], p2[1:], p2[:-1]], 1).reshape(-1, 3)
            self.add(v + p, ns, c, m)

    def shell(self, levels, c, m=0, steps=64, N=60):
        # Sections are defined by height, centre, breadth, roundness and haunch.
        a = np.array(levels)
        f = PchipInterpolator(a[:, 0], a[:, 1:])
        Z = np.linspace(a[0, 0], a[-1, 0], steps)
        w, y, h, k, b = f(Z).T[:, :, None]
        t = np.arange(N + 1) * np.pi * 2 / N

        def shape(x):
            return np.sign(x) * np.abs(x) ** k

        x = shape(np.sin(t))
        dy = shape(np.cos(t))
        yy = y + dy * h + b * x * x * np.maximum(dy, 0.0)
        xyz = np.stack([w * x, yy, 0 * x + Z[:, None]], 2)
        tn = np.gradient(xyz, axis=1)
        tn[:, 0] = tn[:, -1] = 0.5 * (tn[:, 0] + tn[:, -1])
        normal = nrm(np.cross(np.gradient(xyz, axis=0), tn))

        def tri(v):
            return np.stack(
                [v[:-1, :-1], v[1:, :-1], v[1:, 1:], v[:-1, :-1], v[1:, 1:], v[:-1, 1:]], 2
            ).reshape(-1, 3)

        self.add(tri(xyz), tri(normal), c, m)
        for i in [0, -1]:
            a = xyz[i]
            b = a[:-1] * 0 + [0, y[i, 0], a[0, 2]]
            self.add(np.stack([a[:-1], a[1:], b], 1).reshape(-1, 3), [0, 0, 1 if i else -1], c, m)


def makeCube():
    a = Model()
    for R in [yaw(j * pi / 2) for j in range(4)] + [pitch(pi / 2), pitch(-pi / 2)]:
        a.quad(np.array([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) @ R.T * 0.5, [1] * 3)
    b = np.concatenate(a.data)
    return b[:, :3], b[:, 3:6], b[:, 10:]


cube, normals, uvs = makeCube()
ink = (0.013, 0.018, 0.033)
alloy = (0.22, 0.23, 0.26)
carbon = (0.039, 0.042, 0.053)
gold = (0.94, 0.37, 0.025)
red = (1, 0.012, 0.018)
ice = (0.14, 0.86, 1)
white = (0.85, 0.89, 1)
blue = (0.012, 0.12, 1)
amber = (1, 0.26, 0.015)


def car(kind):
    police = kind == 1
    park = kind == 2
    body = [(0.73, 0.0033, 0.009), (0.009, 0.014, 0.023), (0.36, 0.44, 0.54)][kind]
    a = Model()
    box = a.box
    bar = a.bar
    lathe = a.lathe
    # Lower keel and continuous widebody
    a.shell(
        [
            (-2.39, 0.82, -0.1, 0.03, 0.35, 0),
            (-2.22, 1.016, -0.185, 0.104, 0.34, 0),
            (-1.9, 1.11, -0.19, 0.131, 0.4, 0),
            (0, 1.02, -0.16, 0.192, 0.4, 0),
            (1.6, 1.14, -0.143, 0.21, 0.38, 0),
            (2.28, 1.045, -0.141, 0.186, 0.32, 0),
        ],
        carbon,
        1,
    )
    a.shell(
        [
            (-2.47, 0.85, 0.042, 0.068, 0.36, 0.0),
            (-2.37, 1.033, 0.055, 0.139, 0.4, 0.01),
            (-2.12, 1.12, 0.065, 0.187, 0.48, 0.06),
            (-1.47, 1.175, 0.105, 0.232, 0.55, 0.09),
            (-0.83, 1.089, 0.135, 0.238, 0.57, 0.03),
            (0.4, 1.085, 0.139, 0.241, 0.58, 0.092),
            (1.35, 1.202, 0.14, 0.278, 0.53, 0.097),
            (2.02, 1.16, 0.106, 0.285, 0.37, 0.052),
            (2.265, 1.097, 0.105, 0.257, 0.28, 0.022),
        ],
        body,
        1,
        103,
        84,
    )
    a.shell(
        [
            (-1.25, 0.78, 0.26, 0.045, 0.58, 0),
            (-0.93, 0.908, 0.286, 0.146, 0.5, 0),
            (-0.06, 0.846, 0.562, 0.211, 0.61, 0),
            (0.5, 0.819, 0.58, 0.242, 0.55, 0),
            (1.12, 0.9, 0.42, 0.201, 0.61, 0),
            (1.86, 0.94, 0.278, 0.12, 0.43, 0),
        ],
        (0.011, 0.026, 0.057),
        2,
    )
    a.shell(
        [
            (-0.22, 0.59, 0.724, 0.022, 0.49, 0),
            (0.077, 0.742, 0.754, 0.054, 0.49, 0),
            (0.43, 0.754, 0.762, 0.068, 0.44, 0),
            (0.95, 0.694, 0.644, 0.058, 0.48, 0),
            (1.33, 0.68, 0.513, 0.031, 0.51, 0),
        ],
        body,
        1,
        32,
        36,
    )
    # Recessed front intake, splitter, central nose monogram
    box((0, -0.074, -2.36), (1.823, 0.127, 0.16), ink, 1)
    box((0, -0.152, -2.392), (1.93, 0.032, 0.17), carbon, 1)
    for i in range(-19, 20):
        box((i * 0.044, -0.066, -2.444), (0.014, 0.117, 0.017), alloy, 1, roll(-0.39))
    box((0, 0.059, -2.479), (0.064, 0.046, 0.006), gold, 1, roll(0.78))
    box((0, -0.18, 2.219), (2.11, 0.34, 0.17), ink, 1)
    box((0, 0.144, 2.257), (2.09, 0.23, 0.073), ink, 1)
    box((0, 0.306, 2.262), (2.1, 0.048, 0.041), body, 1)
    box((0, 0.17, 2.302), (2.066, 0.018, 0.026), red, 3)
    for side in [-1, 1]:

        def b(x, y, z, w, h, d, c, m=1, R=None):
            box((side * x, y, z), (w, h, d), c, m, R)

        def line(x, y, z, xx, yy, zz, r, c, m=1):
            bar((side * x, y, z), (side * xx, yy, zz), r, c, m)

        line(0.903, 0.32, -1.03, 0.754, 0.753, 0.02, 0.055, body)
        line(0.751, 0.749, 0, 0.756, 0.765, 0.59, 0.071, body)
        line(0.756, 0.765, 0.59, 0.959, 0.407, 1.67, 0.106, body)
        line(0.819, 0.73, 0.45, 0.917, 0.411, 0.503, 0.048, carbon)
        line(0.956, 0.38, -0.9, 0.997, 0.405, 0.83, 0.027, alloy)
        line(0.87, 0.41, -0.56, 1.162, 0.486, -0.618, 0.048, carbon)
        b(1.181, 0.49, -0.62, 0.21, 0.085, 0.118, body, 1, yaw(-side * 0.172))
        b(1.181, 0.49, -0.556, 0.168, 0.06, 0.015, ink, 2, yaw(-side * 0.172))
        # LED matrix headlights and aero creases
        R = yaw(-side * 0.145) @ pitch(0.19)
        b(0.725, 0.101, -2.438, 0.542, 0.119, 0.086, carbon, 1, R)
        for k in range(2):
            b(
                0.718,
                0.078 + k * 0.048,
                -2.493 + k * 0.012,
                0.47,
                0.019,
                0.022,
                ice if not k else white,
                3,
                R,
            )
        for i in range(7):
            b(0.567 + 0.05 * i, 0.099, -2.495 + i * 0.007, 0.013, 0.067, 0.017, white, 3)
        a.light((side * 0.72, 0.1, -2.57), (0.54, 0.77, 1), 0.68, 1)
        line(0.414, 0.155, -2.345, 0.49, 0.313, -1.64, 0.018, carbon)
        line(0.494, 0.313, -1.64, 0.503, 0.373, -1.13, 0.018, carbon)
        for k in range(6):
            b(
                0.727,
                0.354 + k * 0.008,
                -1.512 + k * 0.062,
                0.217,
                0.022,
                0.028,
                carbon,
                1,
                pitch(-0.115) @ roll(side * 0.104),
            )
        b(0.935, 0.1, -2.331, 0.12, 0.029, 0.31, amber, 3, yaw(-side * 0.182))
        # Long dark side intake, navigation lights, scarlet sill, segmented airbrakes
        b(1.066, -0.037, -0.06, 0.076, 0.246, 3.98, carbon, 1)
        b(1.104, -0.098, 0.041, 0.086, 0.051, 3.934, body, 1)
        b(1.114, -0.143, 0.131, 0.053, 0.027, 3.791, ice if park or police else red, 3)
        b(1.172, 0.023, -1.54, 0.035, 0.038, 0.52, amber, 3)
        b(1.172, 0.089, 1.426, 0.061, 0.335, 1.026, ink, 1)
        for k in range(10):
            b(1.201, 0.08, 0.985 + 0.096 * k, 0.05, 0.257, 0.029, alloy, 1, pitch(-0.31))
        b(1.098, 0.158, 0.38, 0.032, 0.043, 0.247, ink, 1)
        if police:
            # roof flashers and two diagonal rescue stripes
            for z in [-1.77, -1.59]:
                line(0.04, 0.319, z, 0.79, 0.365, z + 0.081, 0.099, white)
            b(1.118, 0.128, 0.03, 0.05, 0.281, 1.62, white, 1)
            b(
                0.23,
                0.912,
                0.341,
                0.438,
                0.08,
                0.238,
                blue if side == 1 else red,
                6 if side == 1 else 7,
            )
            a.light((side * 0.232, 0.935, 0.28), blue if side == 1 else red, 1.5, side * 2 + 5)
            b(
                0.814,
                0.095,
                -2.527,
                0.205,
                0.048,
                0.02,
                blue if side == 1 else red,
                6 if side == 1 else 7,
            )
        b(0.729, 0.181, 2.303, 0.654, 0.122, 0.043, (0.28, 0.001, 0.012), 1)
        for k in range(3):
            b(0.738, 0.135 + 0.041 * k, 2.338, 0.614, 0.02, 0.02, red, 3)
        a.light((side * 0.74, 0.182, 2.38), red, 0.531, -1)
        b(1.086, 0.199, 2.099, 0.044, 0.036, 0.399, red, 3)
        # rear wing
        if not park:
            line(0.754, 0.4, 1.676, 0.806, 0.866, 2.028, 0.051, carbon)
            line(0.804, 0.794, 1.981, 0.854, 0.395, 2.096, 0.036, alloy)
            b(
                1.204,
                0.88,
                2.024,
                0.033,
                0.234,
                0.489,
                gold if not police else white,
                1,
                pitch(0.071),
            )
        for j in range(6):
            b(0.124 + j * 0.154, -0.342, 2.193, 0.025, 0.156, 0.35, carbon, 1, pitch(0.209))
    if not park:
        box((0, 0.875, 2.01), (2.41, 0.054, 0.391), carbon, 1, pitch(-0.058))
        box((0, 0.907, 2.181), (2.41, 0.028, 0.04), body, 1)
    for j in range(10):
        box((0, 0.736 - 0.035 * j, 0.905 + 0.112 * j), (1.57, 0.026, 0.095), carbon, 1, pitch(0.27))
    if police:
        box((0, 0.851, 0.31), (1.04, 0.061, 0.29), ink, 1)
    # Embossed ID between the taillights
    box((0, 0.142, 2.329), (0.741, 0.225, 0.06), alloy, 1)
    box((0, 0.142, 2.358), (0.712, 0.21, 0.023), ink, 1)
    a.quad(
        [[-0.34, 0.051, 2.374], [0.34, 0.051, 2.374], [0.34, 0.237, 2.374], [-0.34, 0.237, 2.374]],
        gold,
        4,
    )
    for side in [-1, 1]:
        for y in [0.081, 0.209]:
            lathe((0.311 * side, y, 2.376), [(0.012, 0), (0.009, 0.005), (0, 0.006)], carbon, 1, 8)
    for x in [-0.639, 0, 0.639] if kind == 0 else [-0.621, 0.621]:
        o = (x, -0.154, 2.28)
        lathe(
            o,
            [
                (0.258, -0.33),
                (0.272, -0.09),
                (0.261, 0.031),
                (0.224, 0.164),
                (0.211, 0.178),
                (0.197, 0.172),
                (0.184, 0.146),
                (0.18, 0.064),
                (0, 0.064),
            ],
            carbon,
            1,
        )
        lathe(o, [(0.266, 0.019), (0.223, 0.17), (0.211, 0.182), (0.199, 0.177)], alloy, 1)
        lathe(o, [(0.197, 0.168), (0.192, 0.168), (0.18, 0.145), (0.17, 0.142)], ice, 3)
        lathe(
            o, [(0.147, 0.082), (0.119, 0.173), (0.077, 0.183), (0, 0.181)], (0.116, 0.484, 0.69), 1
        )
        lathe(o, [(0.11, 0.181), (0.073, 0.20), (0, 0.22)], ice, 3)
        for j in range(24):
            R = roll(j * pi / 12)
            box(
                np.array(o) + R @ [0.151, 0, 0.137], (0.092, 0.014, 0.026), alloy, 1, R @ roll(0.44)
            )
        a.light((x, -0.154, 2.5), (0.048, 0.683, 1), 0.75, -2)
    return a


def port():
    a = Model()
    box = a.box
    bar = a.bar
    rng = np.random.default_rng(411)
    # Ground plane and protuberances
    box((0, -7.2, 0), (630, 0.4, 1300), ink, 5)
    for side in (-1, 1):
        for i in range(-14, 17):
            z = i * 29
            box((side * 21, -6.2, z), (17, 3, 28.95), carbon)
            for x in [12.6, 14]:
                box((side * x, -4.68, z), (0.11, 0.12, 28.95), amber if x == 14 else ice, 3)
            for k in range(6):
                h = rng.uniform(1, 3)
                box(
                    (side * 21, -4.7 + h / 2, z + 4.5 * k - 11),
                    (6, h, 4.35),
                    [ink, carbon, (0.17, 0.048, 0.03)][k % 3],
                )
            if i % 2 == 0:
                x = side * 18
                bar((x, -5, z), (x, 14, z), 0.4, carbon)
                bar((x, 8, z), (side * 8, 11, z), 0.31, carbon)
                bar((x, 13, z), (side * 8, 11, z), 0.045, alloy)
                bar((x, 14, z), (side * 21, 8, z), 0.05, alloy)
                box((side * 8, 10.81, z), (0.777, 0.087, 0.257), amber, 3)
                box((x, 14, z), (0.161, 0.197, 0.16), red, 3)
                a.light((side * 8, 10.69, z), amber, 1.3)
                a.light((x, 14.22, z), red, 0.77)
            for k in range(3):
                x = side * 12.65
                y = -3.868
                zz = z - 10 + k * 9.67
                box((x, y - 0.455, zz), (0.158, 0.97, 0.15), ink)
                box((x, y, zz), (0.16, 0.19, 0.174), amber, 3)
                a.light((x, y + 0.12, zz), amber, 1.0)
            if (i + side) % 7 == 0:
                x = side * rng.uniform(59, 73)
                h = rng.uniform(16, 54)
                box((x, h * 0.5 - 5, z), (12, h, 12), (0.025, 0.034, 0.064), 8)
                for q in range(3):
                    r = x + q * 1.1
                    box((r, h - 4, z), (0.22, 7, 0.2), ink)
                    box((r, h - 0.37, z), (0.15, 0.16, 0.15), red, 3)
                box(
                    (x - side * 6.05, h * 0.5 - 5, z + 4),
                    (0.02, h * 0.91, 0.15),
                    red if i % 2 == 0 else ice,
                    3,
                )
        for z in range(-400, 451, 87):
            # dock cranes
            x = side * rng.uniform(24, 33)
            h = rng.uniform(9, 24)
            for f in [-1, 1]:
                for d in [-1, 1]:
                    bar((x + 4 * f, -5, z + 4 * d), (x + 1 * f, h * 0.65, z + 1 * d), 0.52, carbon)
                bar((x - 2 * f, h * 0.64, z), (x + 1.3 * f, h, z), 0.3, carbon)
                bar((x, 3, z + 1 * f), (x - side * 13, h * 0.81, z + 1 * f), 0.25, ink)
                bar((x, h, z), (x - side * 15, h * 0.82, z + 1 * f), 0.076, ink)
                bar(
                    (x - side * 14, h * 0.82, z + 1 * f),
                    (x + side * 7, h * 0.52, z + 1 * f),
                    0.45,
                    ink,
                )
                bar((x, h, z), (x + side * 7, h * 0.55, z + f), 0.1, ink)
                box((x + 2 * f, h * 0.62, z), (3.8, 1, 3.8), carbon)
                box((x + 2 * f, h * 0.633, z), (3.85, 0.26, 3.85), amber, 3)
            box((x, h, z), (0.24, 0.24, 0.24), red, 3)
            a.light((x, h + 0.19, z), red, 1.11)
    for i in range(-30, 32):
        for side in (-1, 1):
            z = i * 14.5
            for j in range(7):
                x = 12.49 * side
                box((x, -5.47, z + j * 1.94), (0.09, 1.34, 0.14), alloy)
                box((x, -5.46, z + j * 1.94), (0.16, 0.27, 0.15), gold)
                if j % 3 == 0:
                    box((x, -5.78, z + j * 1.94), (0.14, 0.08, 0.28), amber, 3)
            box((12.35 * side, -6.283, z), (0.15, 0.16, 14.48), ice, 3)
    # Finish truss
    for side in [-1, 1]:
        for d in [-1, 1]:
            box((9.3 * side, 0.0, d), (1.2, 14, 0.32), carbon)
            box((8.65 * side, 0.3, d), (0.119, 12, 0.181), red, 3)
            box((8.38 * side, 0.3, d), (0.091, 12, 0.094), ice, 3)
            bar((9 * side, 2, d), (5 * side, 6, d), 0.3, ink)
            bar((9 * side, 1.76, d), (5 * side, 5.76, d), 0.089, red, 3)
    for d in [-1, 1]:
        box((0, 6.15, d), (19.9, 2.025, 0.34), carbon)
        box((0, 5.16, d * 1.18), (20, 0.075, 0.11), red, 3)
        box((0, 7.14, d * 1.18), (20, 0.131, 0.127), ice, 3)
        for j in range(42):
            for i in range(4):
                if (i + j) % 2 == 0:
                    box(
                        ((j - 20.5) * 0.458, 5.46 + i * 0.455, 1.181 * d),
                        (0.456, 0.452, 0.026),
                        (0.823, 0.397, 0.38),
                        3,
                    )
        box((0, 6.163, 1.22 * d), (6.801, 1.73, 0.11), ink)
        a.quad(
            [[-3.4, 5.31, 1.29], [3.4, 5.31, 1.29], [3.4, 7.01, 1.29], [-3.4, 7.01, 1.29]], white, 9
        )
        for i in [-8, -4, 4, 8]:
            a.light((i, 5.08, d * 1.31), red, 2)
    return a


def pad():
    a = Model()
    box = a.box
    bar = a.bar
    box((0, -0.911, 0), (17, 0.522, 15), ink, 10)
    for s in [-1, 1]:
        box((s * 7.7, -0.622, 0), (0.07, 0.08, 14), ice, 3)
        box((0, -0.622, s * 7.06), (15.4, 0.08, 0.07), amber, 3)
        for x in [-7, -4, 4, 7]:
            box((x, -0.556, s * 6.78), (0.21, 0.173, 0.2), ink)
            box((x, -0.384, s * 6.78), (0.118, 0.19, 0.118), red, 3)
            a.light((x, -0.306, s * 6.78), red, 0.5)
        for j in range(8):
            box((s * 1.95, -0.645, 2.8 - 0.8 * j), (0.059, 0.013, 0.44), gold)
        box((s * 4.52, 1.9, -6.98), (0.214, 5.1, 0.213), ink)
        bar((s * 4.52, 4.407, -6.98), (s * 4.52, 4.292, -4.2), 0.117, carbon)
        box((s * 4.52, 4.208, -4.2), (1.18, 0.06, 0.403), (0.99, 0.52, 0.24), 3)
        a.light((s * 4.52, 4.106, -4.19), amber, 0.91)
        bar((s * 8.15, 0.42, 7), (s * 8.15, 0.42, -7), 0.045, carbon)
        for j in range(-7, 8):
            bar((s * 8.15, 0.421, j), (s * 8.15, -0.71, j), 0.041, ink)
    return a
