import os
import time
from pathlib import Path

import cv2

from film import post, render
from timeline import shots


def batch():
    os.makedirs("raw", exist_ok=True)
    for begin, end, shot, u, v in shots:
        if shot in ("m1", "m2", "title"):
            continue
        print(shot, time.ctime(), flush=True)
        for i in range(begin, end):
            path = "raw/%04d.jpg" % i
            if Path(path).exists():
                continue
            t = u + (v - u) * (i - begin + 0.5) / (end - begin)
            if shot in ("fly", "front", "gate", "over"):
                span = (v - u) / (end - begin) * 0.19
                a = render(t - span)
                b = render(t + span)
                fr = cv2.addWeighted(a, 0.5, b, 0.5, 0.0)
            else:
                fr = render(t)
            c = cv2.resize(post(fr), (1280, 576), interpolation=cv2.INTER_AREA)
            cv2.imwrite(path, c, [1, 98])
    print("done", time.ctime())


if __name__ == "__main__":
    batch()
