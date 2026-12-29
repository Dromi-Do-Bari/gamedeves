"""Conform studio takes and OpenGL plates to 24 frames/s. Composite rain, scanner and titles."""

import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from timeline import shots

cv2.setNumThreads(3)
W, H = 1280, 576
Y, X = np.mgrid[:H, :W].astype("f")
falloff = np.maximum(0, (X / W - 0.5) ** 2 * 2 + (Y / H - 0.5) ** 2 - 0.22)
vignette = (1.0 - falloff * 0.54)[:, :, None]
rng = np.random.default_rng(515)


def rainfield(n):
    g = np.random.default_rng(n)
    return [g.uniform(0, W, 1700), g.uniform(0, H, 1700), g.uniform(0.0, 1.0, 1700)]


layers = [rainfield(i) for i in [3, 5]]


def rain(frame, i, shot):
    streaks = np.zeros((H, W), np.uint8)
    for k, (x, y, z) in enumerate(layers):
        if shot in ("over", "gate", "front", "fly"):
            vel = 0.024 * (k + 1)
            u = (((x - W / 2) * (1 + vel * (i % 9)) + W / 2) % W).astype("i")
            v = ((y + i * (z + 1) * (7 + 8 * k)) % H).astype("i")
            dx = np.rint((u - W / 2) * vel * (1.1 if shot == "front" else -1.0)).astype("i")
            dy = np.rint(8 + z * 13 + (v - H / 2) * vel * (1 if shot == "front" else -1)).astype(
                "i"
            )
        else:
            u = ((x - i * (z + 1) * (3 + 3 * k)) % W).astype("i")
            v = ((y + i * (z + 1) * (12 + 14 * k)) % H).astype("i")
            dx = np.rint(-3 - z * (4 + 4 * k)).astype("i")
            dy = -dx * 4
        alpha = np.rint(19 + (z**3) * (47 + 22 * k)).astype("i")
        for a, b, c, d, e in zip(u[: 1180 - 680 * k], v, dx, dy, alpha):
            cv2.line(streaks, (a, b), (a + c, b + d), int(e), 1, cv2.LINE_AA)
    streaks = cv2.GaussianBlur(streaks, (3, 3), 0.67)
    return cv2.add(
        frame,
        cv2.merge(
            [
                streaks,
                cv2.convertScaleAbs(streaks, alpha=0.84),
                cv2.convertScaleAbs(streaks, alpha=0.75),
            ]
        ),
    )


def getMira(n):
    cap = cv2.VideoCapture("mira%d.mp4" % n)
    a = []
    while True:
        ok, x = cap.read()
        if not ok:
            break
        a.append(x)
    cap.release()
    return a


def studio(take, frame, shotidx):
    # Straight optical cuts. No interpolation between faces.
    pic = take[frame]
    h, w = pic.shape[:2]
    crop = int(w * 0.45)
    y = max(0, (h - crop) // 2 - (11 if shotidx == 2 else 4))
    pic = cv2.resize(pic[y : y + crop], (W, H), interpolation=cv2.INTER_LANCZOS4)
    if shotidx == 2:
        pic = cv2.resize(pic[29:529, 125:1236], (W, H), interpolation=cv2.INTER_LANCZOS4)
    pic = cv2.addWeighted(pic, 1.24, cv2.GaussianBlur(pic, (5, 5), 1.0), -0.24, 0)
    return cv2.LUT(pic, np.clip(np.arange(256) * 1.055 + 3.0, 0, 255).astype("uint8"))


def font(n, style="SansMono-Bold"):
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVu" + style + ".ttf", n)


def text(s, f, xy, fill, anchor="lm", spacing=0):
    x, y = xy
    if not spacing:
        d.text((x, y), s, font=f, fill=fill, anchor=anchor)
    else:
        length = sum(f.getlength(c) + spacing for c in s) - spacing
        if anchor == "mm":
            x -= length / 2
        for c in s:
            d.text((x, y), c, font=f, fill=fill, anchor="lm")
            x += f.getlength(c) + spacing


def paint(img, action, i):
    global d
    layer = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(layer)
    white = "#fff4d8"
    ice = "#79fff2"
    hot = "#ff285e"
    if action == "location":
        d.rectangle((61, 388, 66, 463), fill=hot)
        d.rectangle((67, 388, 69, 463), fill=ice)
        text("ВЕРФИ", font(47, "Sans-BoldOblique"), (84, 412), white, spacing=4)
        text("02:17   /   СЕКТОР 07", font(18), (87, 452), ice, spacing=2)
        alpha = min(1.0, (i - 3) / 5, (44 - i) / 5)
    elif action == "rec":
        d.ellipse((63, 58, 77, 72), fill=hot)
        text("В ЭФИРЕ    /    73.1 FM", font(18), (90, 65), white, spacing=2)
        alpha = min(1.0, (i - 53) / 7, (110 - i) / 9)
    elif action == "scan":
        alpha = 1
        for x, s in [(58, 1), (1222, -1)]:
            for y, r in [(49, 1), (525, -1)]:
                d.line([(x + s * 33, y), (x, y), (x, y + 21 * r)], fill=ice, width=3)
        text("КАМЕРА   03     /     ВЕРФИ", font(22), (83, 80), white, spacing=2)
        text("02:17:06 · %02d" % (i % 24), font(21), (1186, 80), ice, anchor="rm")
        if i < 355:
            y = 84 + (i - 334) * 19
            d.rectangle((140, y, 1140, y + 2), fill=ice)
            d.rectangle((184, y - 4, 1096, y + 5), fill="#78ffee36")
        if i >= 349:
            d.rectangle((414, 404, 866, 467), fill="#090c1dee")
            text("V–731", font(32, "Sans-BoldOblique"), (444, 434), white)
        if i >= 355:
            d.rectangle((591, 404, 866, 467), fill=hot)
            text("ШТРАФ НАЗНАЧЕН", font(24), (729, 434), white, "mm", 1)
        alpha = min(alpha, (375 - i) / 4)
    elif action == "title":
        alpha = min(1.0, (i - 563) / 5, (612 - i) / 10.0)
        text("V E S P E R    /    7 3 . 1   F M", font(22), (640, 193), ice, "mm", 2)
        for dx, dy, col in [(6, 6, hot), (-3, -1, "#13b8be"), (0, 0, white)]:
            text("ДВОЙНИК", font(123, "Sans-BoldOblique"), (640 + dx, 292 + dy), col, "mm", 1)
        text("Ч У Ж О Й   Н О М Е Р", font(21), (640, 392), white, "mm", 3)
    a = np.asarray(layer)
    blend = np.clip(alpha, 0, 1) * a[:, :, 3:4] / 255.0
    shade = cv2.GaussianBlur(a[:, :, 3], (0, 0), 4.0)
    shade = shade.astype("f")[:, :, None] / 255.0
    return np.clip(
        img * (1 - blend) * (1.0 - shade * 0.95) + a[:, :, 2::-1] * blend, 0, 255
    ).astype("uint8")


def conform():
    Path("frames").mkdir(exist_ok=True)
    actors = {"m1": getMira(1), "m2": getMira(2)}
    for j, (start, end, k, u, v) in enumerate(shots):
        print(k, start, end, flush=True)
        for i in range(start, end):
            if len(sys.argv) > 1 and str(i) not in sys.argv[1:]:
                continue
            if k in actors:
                frame = studio(actors[k], u + i - start, 2 if start == 282 else 0)
            elif k == "title":
                frame = np.zeros((H, W, 3), np.uint8) + np.array([25, 5, 12], np.uint8)
            else:
                x = cv2.imread("raw/%04d.jpg" % i)
                if k == "scan":
                    s = cv2.cvtColor(x, cv2.COLOR_BGR2GRAY)
                    x = cv2.addWeighted(
                        x, 0.56, cv2.merge((s, s, cv2.convertScaleAbs(s, alpha=0.64))), 0.55, 0.0
                    )
                    x[::3] = cv2.convertScaleAbs(x[::3], alpha=0.68)
                if k in ["fly", "pad"]:
                    x = cv2.GaussianBlur(x, (3, 3), 0.62)
                elif k in ["over", "front", "gate"]:
                    soft = cv2.GaussianBlur(x, (11, 11), 2.6)
                    a = (
                        np.clip(
                            ((X / W - 0.5) * 1.97) ** 2 + ((Y / H - 0.5) * 1.71) ** 2 - 0.18, 0, 1
                        )
                    )[:, :, None]
                    x = np.clip(soft * a + x * (1.0 - a), 0.0, 255.0).astype("uint8")
                frame = rain(x, i, k)
                frame = cv2.addWeighted(
                    frame, 1.01, cv2.GaussianBlur(frame, (0, 0), 3.0), 0.035, 1.0
                )
            if k == "fly" and i >= 4:
                frame = paint(frame, "location", i)
            if start == 44 and i >= 54 and i < 110:
                frame = paint(frame, "rec", i)
            if k == "title":
                frame = paint(frame, "title", i)
            if k == "scan":
                frame = paint(frame, "scan", i)
            if i < 6:
                frame = cv2.convertScaleAbs(frame, alpha=(i + 1) / 6.0)
            if 559 <= i < 564:
                frame = cv2.convertScaleAbs(frame, alpha=(564 - i) / 6.0)
            if i in (251, 252, 282, 334):
                frame = cv2.addWeighted(frame, 0.84, frame, 0, 68 if i in (252, 334) else 21)
            grain = rng.normal(0, 1.57, (H, W)).astype(np.float32)
            frame = np.clip(frame * vignette + grain[:, :, None], 0, 255).astype(np.uint8)
            cv2.imwrite("frames/%04d.jpg" % i, frame, [1, 97])


if __name__ == "__main__":
    conform()
