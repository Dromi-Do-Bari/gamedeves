"""Offline CGI pass for Vesper. Run from this directory. Python 3, ModernGL EGL, Pillow, scipy, numpy and OpenCV."""

import os
import sys
import time
from math import cos, pi, sin
from pathlib import Path

import cv2
import moderngl as gl
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from mesh import car, mat4, nrm, pad, pitch, port, roll, yaw

cv2.setNumThreads(3)
W = int(os.environ.get("W", 1280))
H = W * 9 // 20
ctx = gl.create_standalone_context(backend="egl")
out = ctx.texture((W, H), 4, dtype="f2")
fb = ctx.framebuffer(out, ctx.depth_renderbuffer((W, H)))
fb.use()
quad = """#version 330
out vec2 uv;
void main(){
    vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    uv=p;gl_Position=vec4(2.*p-1.,0.,1.);
}"""


def shader(v, f):
    return ctx.program(
        vertex_shader=v, fragment_shader=f.replace("#include", Path("sky.glsl").read_text())
    )


prog = shader(Path("world.vert").read_text(), Path("world.frag").read_text())
background = shader(
    quad,
    """#version 330
in vec2 uv;
out vec4 frag;
uniform mat3 v;
#include
void main(){vec3 r=normalize(v*vec3(2.*uv-1.,1.));frag=vec4(sky(r),1.);}""",
)
back = ctx.vertex_array(background, [])
textures = []


def texture(img, unit):
    a = np.asarray(img, dtype=np.uint8)[::-1].copy()
    tex = ctx.texture((a.shape[1], a.shape[0]), 3, a.tobytes(), alignment=1)
    tex.build_mipmaps()
    tex.use(unit)
    textures.append(tex)


def lettering(sz, t, f, fg, bg):
    im = Image.new("RGB", sz, bg)
    d = ImageDraw.Draw(im)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", f)
    d.text((sz[0] / 2, sz[1] / 2 - f * 0.046), t, fill=fg, font=font, anchor="mm", stroke_width=1)
    return im


texture(Image.open("harbour.png").convert("RGB"), 0)
texture(lettering((640, 176), "V–731", 134, (4, 4, 8), (255, 169, 18)), 1)
texture(lettering((768, 192), "ФИНИШ", 149, (255, 213, 122), (2, 1, 7)), 2)
texture(np.random.default_rng(42).integers(0, 256, (512, 512, 3), dtype=np.uint8), 3)
for i, n in enumerate(["hdr", "plate", "banner", "grain"]):
    prog[n] = i


def send(u, value):
    u.write(np.ascontiguousarray(value.T, np.float32))


def mesh(obj):
    arr = np.concatenate(obj.data)
    vao = ctx.vertex_array(
        prog, [(ctx.buffer(arr), "3f 3f 3f 1f 2f", "position", "norm", "rgb", "material", "uv")]
    )
    return (vao, obj.lights)


redcar, police, player = [mesh(car(i)) for i in range(3)]
city = mesh(port())
deck = mesh(pad())
lamp = shader(
    """#version 330
layout(location=0) in vec3 position;
layout(location=1) in vec3 rgb;
layout(location=2) in vec2 st;
out vec3 c;
out vec2 q;
void main(){gl_Position=vec4(position,1.);q=st;c=rgb;}""",
    """#version 330
in vec2 q;in vec3 c;
out vec4 frag;
void main(){
    float d=dot(q,q);
    float intensity=.16*exp(-4.2*d)+.784*exp(-23.*d)+1.4*exp(-163.*d)+
                    .43*exp(-abs(q.y)*141.-q.x*q.x*4.);
    frag=vec4(intensity*c,1.);
}""",
)
buf = ctx.buffer(reserve=640000)
lamps = ctx.vertex_array(lamp, [(buf, "3f 3f 2f", "position", "rgb", "st")])
exhaust = shader(
    """#version 330
in vec3 position;
in vec2 uv;
out vec2 st;
uniform mat4 mvp;
void main(){gl_Position=mvp*vec4(position,1.);st=uv;}
""",
    """#version 330
in vec2 st;out vec4 frag;
uniform float time;
void main(){
    float core=exp(-6.*abs(st.x));
    float bands=.75+.23*cos(st.y*74.-time*47.);
    vec3 col=mix(vec3(.13,1.22,1.72),vec3(.014,.071,.86),st.y);
    frag=vec4(col*(.34+core*(bands+.57))*pow(1.-st.y,2.)*(1.-abs(st.x)),1.);
}""",
)
jets = []
for j in range(3):
    verts = []
    for x in [-0.639, 0, 0.639] if j == 0 else [-0.621, 0.621]:
        for a in range(4):
            for i, k in [(0, 0), (0, 1), (1, 1), (0, 0), (1, 1), (1, 0)]:
                w = (i * 2 - 1) * (0.151 + k * 0.342)
                verts.append(
                    [
                        x + cos(a * pi / 4) * w,
                        -0.154 + sin(a * pi / 4) * w,
                        2.411 + k * (6.9 if j < 2 else 0.158),
                        i * 2 - 1,
                        k,
                    ]
                )
    jets.append(
        ctx.vertex_array(exhaust, [(ctx.buffer(np.array(verts, "f4")), "3f 2f", "position", "uv")])
    )


def position(t):
    x = 1.38 * sin(2.87 * t) + 0.64 * sin(4.06 * t + 0.3)
    y = 0.67 + 0.58 * cos(2.4 * t)
    z = (7.85 - t) * 53
    return np.array([x, y, z])


def motion(t):
    return (
        yaw(-0.078 * cos(t * 2.85))
        @ roll(-0.18 * sin(t * 2.87) + 0.04 * sin(6.92 * t))
        @ pitch(-0.027 * sin(t * 2.4))
    )


def track(t):
    p = position(t)
    R = motion(t)
    f = 40
    cops = [
        (
            p
            + [
                side * (3.65 + 1.6 * sin(t * 2.92)),
                0.71 + side * 0.86 * sin(t * 1.7),
                10 + side * 2.7 + 4.0 * cos(t * 3.0),
            ],
            motion(t + 0.37 * side),
        )
        for side in (-1, 1)
    ]
    if t < 2.8:
        u = t / 1.58
        eye = np.array([-5.75 - u * 1.5, -1.24 + 2.35 * u, 189.0 - 12 * u])
        aim = eye + [0.048, 0.12, -1]
        f = 65.0 - 4 * u
        tilt = 0.006
        cops = [
            (eye + [4.62 + u, 2.0, 5.0 - u * 41.0], roll(-0.16)),
            (eye + [-1.88 - u * 0.4, 2.93, 11.0 - u * 39.0], roll(-0.12)),
        ]
        p = eye + [1.1, 1.25, -2.0 - u * 52.0]
        R = roll(0.116)
    elif t < 4.96:
        u = (t - 2.8) / 2.16
        eye = p + [6.6 - 4.0 * u, 5.1 - 3.85 * u, 15.0 - 7.71 * u]
        aim = p + [0, 0.09 - 0.043 * u, 1.39 + 1.1 * (1 - u)]
        f = 53 - 8 * u
        tilt = 0.116 - 0.198 * u
    elif t < 6.96:
        u = (t - 4.96) / 2
        eye = p + [-3.37 + 5.6 * u, 1.07 - 1.04 * u, -5.9 - 0.53 * cos(u * 5.0)]
        aim = p + [0.23 * cos(u * pi), 0.191, -0.72]
        f = 54 - 4 * u
        tilt = -0.185 + 0.288 * u
    elif t < 8.63:
        u = (t - 6.96) / 1.67
        eye = p + [-1.28 + 2.6 * u, 0.65 - 0.33 * u, 7.22 + 0.55 * sin(u * pi)]
        aim = p + [0, 0.85 - 0.78 * u, 1.31]
        f = 60 - 3 * u
        tilt = 0.131 * cos(u * pi)
    elif t < 11.95:
        u = min(1.0, (t - 8.63) / 1.73)
        u = 1 - (1 - u) ** 3
        eye = p + R @ [0.754 * (1 - u), 0.487 - 0.32 * u, 5.961 - 1.92 * u]
        aim = p + R @ [0, 0.097 + 0.016 * u, 2.16]
        f = 52 - 5 * u
        tilt = -0.081 * (1 - u)
    elif t < 13.38:
        u = t - 11.95
        p = position(9.4 + u)
        R = motion(9.4 + u)
        cops = [
            (
                p
                + [
                    side * (2.63 + 1.06 * sin(t * 2.92)),
                    0.92 + side * 0.67 * sin(t * 1.7),
                    10 + side * 3.4,
                ],
                motion(t + 0.37 * side),
            )
            for side in (-1, 1)
        ]
        eye = position(10.03) + [5, 1.0, 0]
        aim = position(10.03) + [0, 0.21, 10.0 * np.tanh((0.63 - u) * 6.0)]
        f = 59
        tilt = 0.087
    else:
        u = (t - 13.38) / 3.08
        p = np.array([0, 0.034 * sin(3 * t), 0])
        R = roll(0.007 * sin(t * 4.0))
        eye = np.array([-5.34 + 3.38 * u, 3.7 - 2.6 * u, 8.35 - 0.41 * u])
        aim = np.array([0, 0.074, 1.28])
        f = 52 - 5 * u
        tilt = -0.081 + 0.092 * u
        cops = []
    return p, R, cops, eye, aim, f, tilt


def camera(eye, aim, f, tilt):
    front = nrm(aim - eye)
    right = nrm(np.cross(front, [0, 1, 0]))
    up = np.cross(right, front)
    T = roll(tilt) @ np.stack([right, up, -front])
    k = np.tan(np.deg2rad(f * 0.5))
    proj = np.zeros((4, 4))
    proj[0, 0] = 1 / k
    proj[1, 1] = W / (H * k)
    proj[2, 2] = -1.00013
    proj[2, 3] = -0.12001
    proj[3, 2] = -1
    return proj @ mat4(-T @ eye, T), T.T @ np.diag([k, k * H / W, -1.0])


square = np.array([[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]], float)


def render(t):
    fb.clear()
    ctx.disable(gl.BLEND | gl.DEPTH_TEST)
    p, R, cops, eye, aim, f, tilt = track(t)
    vp, T = camera(eye, aim, f, tilt)
    send(background["v"], T)
    back.render(vertices=3)
    send(prog["vp"], vp)
    prog["eye"] = tuple(eye)
    prog["time"] = t
    ctx.enable(gl.DEPTH_TEST)
    surfaces = (
        [(redcar if cops else player, mat4(p, R), 0 if cops else 2)]
        + [(police, mat4(*arg), 1) for arg in cops]
        + [(city if cops else deck, np.eye(4), -1)]
    )
    lights = []
    plumes = []
    for j, ((vao, L), M, kind) in enumerate(surfaces):
        phase = t * 26 + j * 2
        send(prog["model"], M)
        prog["phase"] = phase
        prog["vehicle"] = kind
        vao.render()
        if kind >= 0:
            plumes.append((kind, vp @ M))
        for xyz, col, size, mode in L:
            pt = M @ [*xyz, 1]
            rel = eye - pt[:3]
            if mode < 0 and rel @ M[:3, 2] <= 0:
                continue
            if mode == 1 and rel @ M[:3, 2] >= 0:
                continue
            X, Y, Z, D = vp @ pt
            if D < 0.3 or abs(X) > D + size or abs(Y) > D + size:
                continue
            if mode > 2 and sin(phase) * (mode - 5) < 0:
                continue
            a = np.empty((6, 8), np.float32)
            a[:, :2] = (square * size * np.array([1.0, W / H]) + [X, Y]) / D
            a[:, 2] = Z / D - 0.0003
            a[:, 3:6] = (
                np.array(col)
                * (0.55 + 0.1 * cos(t * 27) if mode == -2 else 1.0)
                * np.exp(-max(0, D - 8) * 0.015)
            )
            a[:, 6:] = square
            lights.append(a)
    ctx.enable(gl.BLEND)
    ctx.blend_func = gl.ONE, gl.ONE
    fb.depth_mask = False
    for kind, M in plumes:
        send(exhaust["mvp"], M)
        exhaust["time"] = t
        jets[kind].render()
    if lights:
        b = np.concatenate(lights)
        buf.write(b)
        lamps.render(vertices=len(b))
    fb.depth_mask = True
    ctx.disable(gl.BLEND | gl.DEPTH_TEST)
    data = fb.read(components=3, dtype="f4")
    return np.frombuffer(data, "f4").reshape(H, W, 3)[::-1].copy()


def post(frame):
    h, w = frame.shape[:2]
    base = cv2.resize(frame, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    light = np.maximum(0, base - 0.58)
    bloom = (
        cv2.GaussianBlur(light, (0, 0), 2.1) * 0.29 + cv2.GaussianBlur(light, (0, 0), 10.0) * 0.143
    )
    bloom += cv2.GaussianBlur(light, (0, 0), sigmaX=17, sigmaY=0.542) * 0.182
    frame += cv2.resize(bloom, (w, h))
    frame *= 0.64
    film = frame * (2.51 * frame + 0.03) / (frame * (2.43 * frame + 0.59) + 0.14)
    return np.clip(np.sqrt(np.maximum(0, (film - 0.015) * 1.03)) * 255.0, 0, 255).astype("uint8")[
        :, :, ::-1
    ]


if __name__ == "__main__":
    for s in sys.argv[1:]:
        now = time.time()
        fr = render(float(s))
        cv2.imwrite("look" + s + ".jpg", post(fr), [1, 98])
        print(s, round(time.time() - now, 3), flush=True)
