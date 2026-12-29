"""Score uses the existing game's original Sound loops. No audio from generated video takes."""

import base64
import json
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

b = Path("../vesper/src/main/assets/sound/bank.js").read_text()
o = json.loads(b[b.index("(") + 1 : b.rindex(")")])
sr = 48000


def pcm(data):
    return np.frombuffer(
        subprocess.run(
            [
                "ffmpeg",
                "-loglevel",
                "error",
                "-i",
                "-",
                "-ac",
                "1",
                "-ar",
                str(sr),
                "-f",
                "f32le",
                "-",
            ],
            input=base64.b64decode(data),
            check=True,
            stdout=subprocess.PIPE,
        ).stdout,
        dtype="<f4",
    )


fx = pcm(o["fx"])
score = pcm(o["score"])


def clip(k):
    off, dur = o["cuts"][k]
    return fx[round(off * sr) : round((off + dur) * sr)]


def secs(n):
    return round(n * sr)


duration = 25.5
N = secs(duration)


def track():
    return np.zeros((N, 2))


bed = track()
lines = track()
music = track()
rng = np.random.default_rng(731)


def place(target, y, t, gain=1, pan=0, fade=0.02):
    start = secs(t)
    d = min(N - start, len(y))
    p = np.linspace(0, 1, d)
    v = y[:d].copy()
    v *= gain * np.minimum(1, np.minimum(1 - p, p) * (d / sr) / fade)
    if not np.isscalar(pan):
        pan = pan[0] + (pan[1] - pan[0]) * p
    target[start : start + d, 0] += v * np.sqrt(1.0 - pan)
    target[start : start + d, 1] += v * np.sqrt(1.0 + pan)


def stretch(y, k):
    return np.interp(np.arange(0, len(y) - 1, k), np.arange(len(y)), y)


def noise(n, f1, f2):
    y = sosfilt(
        butter(2, [f1, f2], fs=sr, btype="bandpass", output="sos"), rng.normal(size=secs(n))
    )
    return y / y.std()


def fall(t, d, f, g, amp):
    a = np.arange(secs(d)) / sr
    place(
        bed,
        np.sin(np.cumsum(f * (g / f) ** (a / d)) * 2 * np.pi / sr) * np.exp(-2.0 * a / d),
        t,
        amp,
        0,
        0.012,
    )


def sweep(t, d, vol, pan):
    a = np.linspace(0, 1, secs(d))
    p = np.tanh(7 * (a - 0.5))
    freq = 112.0 - p * 66
    phi = 2 * np.pi * np.cumsum(freq) / sr
    y = (
        np.sin(phi)
        + 0.44 * np.sin(2.02 * phi)
        + 0.11 * np.sin(phi * 7)
        + 0.29 * noise(d, 90, 1340)
        + 0.057 * noise(d, 1090, 4000)
    )
    place(bed, y * np.exp(-35 * (a - 0.51) ** 2), t, vol, pan, 0.05)


def env(points):
    return np.interp(np.arange(N) / sr, *zip(*points))[:, None]


for j in range(2):
    for t in (0, 6.6, 13.2, 19.8):
        place(bed, np.roll(clip("rain"), int(j * sr * 3.1)), t, 0.34, -0.88 + 1.76 * j, 0.61)
for t in [0.0, 8.0, 16.0, 24.0]:
    place(bed, clip("fan"), t, 0.32, -0.22, 0.58)
for t, pan, level in [
    (0, 0.45, 0.36),
    (0.44, -0.7, 0.35),
    (4.36, -0.65, 0.29),
    (6.21, 0.52, 0.24),
    (8.64, -0.25, 0.62),
    (10.1, 0.59, 0.22),
    (16.65, 0.18, 0.22),
    (22.91, -0.33, 0.16),
]:
    place(bed, stretch(clip("jet"), 1.23 if t < 15 else 0.91), t, level, (pan, -pan), 0.055)
for t, d, v, p in [
    (0, 1.0, 0.112, (0.82, -0.68)),
    (0.54, 1.25, 0.082, (-0.7, 0.78)),
    (4.05, 1.36, 0.127, (-0.9, 0.85)),
    (6.1, 1.43, 0.074, (0.81, -0.96)),
    (8.82, 1.68, 0.125, (0.84, -0.74)),
    (10.03, 1.08, 0.111, (-0.71, 0.47)),
    (16.03, 1.52, 0.092, (0.27, -0.23)),
]:
    sweep(t, d, v, p)
# Passing siren, air rush, cockpit relay, scan pulses, sub impact
for t, n, pan in [(0.15, 1.64, 0.77), (4.44, 6.74, -0.62)]:
    a = np.arange(secs(n)) / sr
    y = np.sin(np.cumsum(697 + 141 * np.sin(7.7 * a) + 64 * np.sin(a * 2.7)) * 2 * np.pi / sr)
    place(bed, y, t, 0.027, (pan, -pan), 0.71)
for t in [1.71, 10.43, 13.92, 16.57, 23.59]:
    place(bed, clip("tune"), t, 0.18, 0.35, 0.025)
for t in [10.47, 14.18, 14.54, 15.01, 15.14]:
    fall(t, 0.18, 1420 if t < 15 else 771, 920 if t < 15 else 553, 0.051)
for t in [0.0, 4.62, 9.78, 11.73, 15.0, 23.49]:
    fall(t, 0.94, 92, 32, 0.137)
bed *= env(
    [
        (0, 0.71),
        (1.6, 0.89),
        (1.9, 0.22),
        (4.37, 0.21),
        (4.66, 0.92),
        (5.73, 0.85),
        (6.08, 0.48),
        (8.61, 0.46),
        (9.05, 0.82),
        (11.64, 0.83),
        (11.8, 0.31),
        (15.1, 0.36),
        (16.7, 0.56),
        (17.36, 0.28),
        (23.16, 0.22),
        (23.52, 0.86),
        (24.8, 0.27),
        (25.5, 0),
    ]
)
cues = [(1.86, "fm"), (5.96, "rush"), (12.29, "number"), (16.83, "window"), (20.37, "promise")]
for t, k in cues:
    place(lines, clip(k), t, 0.91)
    for j in range(3):
        place(lines, clip(k), t + 0.061 + j * 0.031, 0.037 / (1 + j), -0.46 + 0.46 * j)
for j in [0, 1]:
    a = np.tile(score[secs(24 * j) : secs(24 * (j + 1))], 2)[:N]
    mix = env(
        [
            (0, 0.36),
            (1.65, 0.43),
            (1.92, 0.17),
            (4.82, 0.16),
            (5.75, 0.28),
            (6.0, 0.14),
            (8.83, 0.14),
            (9.12, 0.42),
            (11.56, 0.36),
            (11.82, 0.046),
            (13.98, 0.058),
            (14.6, 0.151),
            (16.6, 0.211),
            (17.0, 0.135),
            (22.95, 0.096),
            (23.49, 0.4),
            (24.66, 0.32),
            (25.49, 0),
        ]
    )
    rush = env([(0, 0.5), (1.6, 0.35), (1.87, 0), (4.26, 0), (4.87, 1), (11.47, 1), (11.83, 0)])
    music += a[:, None] * mix * (rush if j else 1 - rush)
for filename, x in [("effects", bed), ("mix", bed + lines + music)]:
    print(filename, np.max(np.abs(x)), np.sqrt(np.mean(x * x)))
    (np.tanh(x * 1.52) * 0.96).astype("<f4").tofile(filename + ".f32")
