"""Bake the homepage cat animations offline. Needs Python 3 and NumPy.

Download the original CC0 GLB from https://mint.gg/free-3d-models/ragdoll-cat
and run 'python3 scripts/rig-ragdoll.py /path/to/ragdoll-cat.glb' from repo root.
The coordinates and joint masks below are specific to this mesh (+Y up, +Z forward).
"""

import json
import struct
import sys
from hashlib import sha256
from math import acos, atan2, cos, hypot, pi, sin
from pathlib import Path

import numpy as np

source = Path(sys.argv[1]).read_bytes()
if (
    sha256(source).hexdigest()
    != "122ad9c9ace66b0dd6e8c980891c81a913843dd0a51f671d44ea88138e82910f"
):
    raise ValueError("Expected the original, unrigged Mint Ragdoll Cat GLB")
length = struct.unpack_from("<I", source, 12)[0]
g = json.loads(source[20 : 20 + length])
buf = source[28 + length :]
p = np.frombuffer(buf, dtype="<f4", count=g["accessors"][0]["count"] * 3).reshape(-1, 3)
out = bytearray(buf)


def acc(data, typ, kt=5126):
    data = np.asarray(data, dtype={5126: "<f4", 5123: "<u2"}[kt])
    view = {"buffer": 0, "byteOffset": len(out), "byteLength": data.nbytes}
    g["bufferViews"].append(view)
    out.extend(data.tobytes())
    out.extend(b"\x00" * (-len(out) % 4))
    a = {
        "componentType": kt,
        "bufferView": len(g["bufferViews"]) - 1,
        "type": typ,
        "count": len(data),
    }
    if typ == "SCALAR":
        a.update(min=[float(data.min())], max=[float(data.max())])
    g["accessors"].append(a)
    return len(g["accessors"]) - 1


joints = {}


def bone(name, parent, x, y, z):
    xyz = np.array([x, y, z])
    pos = xyz - joints[parent] if parent else xyz
    joints[name] = xyz
    if parent:
        g["nodes"][list(joints).index(parent) + 1].setdefault("children", []).append(
            len(joints)
        )
    g["nodes"].append({"name": name, "translation": pos.tolist()})


bone("Pelvis", None, 0, 0.07, -0.27)
bone("Spine", "Pelvis", 0, 0.08, 0)
bone("Chest", "Spine", 0, 0.08, 0.34)
bone("Neck", "Chest", 0, 0.15, 0.51)
bone("Head", "Neck", 0, 0.34, 0.63)
for i, (y, z) in enumerate(
    [(0.2, -0.355), (0.32, -0.445), (0.445, -0.55), (0.505, -0.675), (0.48, -0.81)]
):
    bone("Tail" + str(i), "Pelvis" if not i else "Tail" + str(i - 1), 0, y, z)
for side, sign in [("L", 1), ("R", -1)]:
    bone("Ear" + side, "Head", 0.16, 0.56, 0.68)
    for k, front in [("F", True), ("H", False)]:
        name = k + side
        bone(
            name + "Upper",
            "Chest" if front else "Pelvis",
            0.126 * sign,
            0.04,
            0.41 if front else -0.27,
        )
        bone(
            name + "Lower",
            name + "Upper",
            0.13 * sign,
            -0.29 if front else -0.26,
            0.357 if front else -0.175,
        )
        bone(
            name + "Ankle",
            name + "Lower",
            0.13 * sign,
            -0.54 if front else -0.455,
            0.425 if front else -0.36,
        )
        bone(
            name + "Paw",
            name + "Ankle",
            0.13 * sign,
            -0.647,
            0.45 if front else -0.326,
        )


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


x, y, z = p.T


def ramp(v, a, b):
    return smooth((v - a) / (b - a))


weights = {}
# dorsal chain
front = ramp(z, 0, 0.4)
back = ramp(z, 0, -0.29)
# The long ruff stays with the chest, below the muzzle.
neck = ramp(z * 0.46 + y, 0.16, 0.54) * ramp(z, 0.24, 0.54)
head = ramp(z * 0.5 + y, 0.41, 0.65) * ramp(z, 0.33, 0.61)
ear = ramp(y, 0.555, 0.652) * ramp(abs(x), 0.08, 0.145)
tail = ramp(y - z, 0.5, 0.835) * ramp(-z, 0.225, 0.39)
leg = (
    ramp(-y + abs(x) * 0.56, 0.158, 0.49)
    * ramp(abs(z), 0.085, 0.265)
    * ramp(z, 0.735, 0.52)
    * ramp(abs(x) + 0.55 * np.maximum(0, -y - 0.32), 0.004, 0.132)
)
body = 1 - leg - tail
weights["Pelvis"] = body * back
weights["Spine"] = body * (1 - back - front) * (1 - neck)
weights["Chest"] = body * front * (1 - neck)
weights["Neck"] = body * neck * (1 - head)
weights["Head"] = body * head * (1 - ear)
t = np.interp(0.52 * y - z, [0.46, 0.61, 0.78, 0.94, 1.06], np.arange(5))
for i in range(5):
    weights["Tail" + str(i)] = tail * np.maximum(1 - abs(t - i), 0)
for s, mask in [("L", x > 0), ("R", x <= 0)]:
    weights["Ear" + s] = body * head * ear * mask
    for k, front in [("F", True), ("H", False)]:
        w = leg * mask * ((z > 0) if front else (z <= 0))
        lower = ramp(y, -0.23, -0.456) if front else ramp(y, -0.17, -0.43)
        ankle = ramp(y, -0.46, -0.60) if front else ramp(y, -0.38, -0.55)
        paw = ramp(y, -0.57, -0.657)
        for key, bw in [
            ("Upper", 1 - lower),
            ("Lower", lower * (1 - ankle)),
            ("Ankle", ankle * (1 - paw)),
            ("Paw", paw),
        ]:
            weights[k + s + key] = w * bw
w = np.array([weights[n] for n in joints]).T
# Smooth across mesh edges, welding the duplicated vertices along UV seams.
_, welded = np.unique(p, axis=0, return_inverse=True)
triangles = np.frombuffer(
    buf,
    dtype="<u4",
    offset=g["bufferViews"][3]["byteOffset"],
    count=g["accessors"][3]["count"],
).reshape(-1, 3)
a, b = welded[triangles].flatten(), np.roll(triangles, 1, axis=1).flatten()
degree = np.bincount(a, minlength=len(p))
for _ in range(4):
    neighbors = np.zeros_like(w)
    np.add.at(neighbors, a, w[b])
    w = w * 0.46 + 0.54 * neighbors[welded] / np.maximum(1, degree[welded, None])
idx = w.argsort(axis=1)[:, -4:][:, ::-1]
vals = np.take_along_axis(w, idx, axis=1)
attr = g["meshes"][0]["primitives"][0]["attributes"]
attr["JOINTS_0"] = acc(idx, "VEC4", 5123)
attr["WEIGHTS_0"] = acc(vals / vals.sum(axis=1)[:, None], "VEC4")
inv = np.tile(np.eye(4), (len(joints), 1, 1))
inv[:, 3, :3] = -np.array(list(joints.values()))
g["skins"] = [
    {
        "inverseBindMatrices": acc(inv, "MAT4"),
        "joints": list(range(1, len(joints) + 1)),
        "skeleton": 1,
    }
]
g["nodes"][0].update(skin=0, name="Ragdoll")
g["scenes"][0]["nodes"].append(1)
g["animations"] = []


# Angles from vertical down, positive forward. Shoulder/knee IK with paw targets on the ground.
def quat(x=0, y=0, z=0):
    a, b, c = cos(x / 2), cos(y / 2), cos(z / 2)
    d, e, f = sin(x / 2), sin(y / 2), sin(z / 2)
    return [
        d * b * c + a * e * f,
        a * e * c - d * b * f,
        a * b * f + d * e * c,
        a * b * c - d * e * f,
    ]


def bend_leg(q, name, target, angle, toe, parent_pitch):
    # Two-link IK in the sagittal plane. The wrist angle is independent,
    # keeping the pad level when the elbow/knee folds.
    a, b, c, d = [
        joints[name + suffix][1:] for suffix in ["Upper", "Lower", "Ankle", "Paw"]
    ]
    rest1, rest2, rest3 = [atan2(dz, -dy) for dy, dz in [b - a, c - b, d - c]]
    l1, l2, l3 = [hypot(*v) for v in [b - a, c - b, d - c]]
    vy, vz = target - np.array([-l3 * cos(angle), l3 * sin(angle)])
    r = hypot(vy, vz)
    bend = acos(min(1, max(-1, (r * r - l1 * l1 - l2 * l2) / (2 * l1 * l2)))) * (
        1 if name[0] == "F" else -1
    )
    upper = atan2(vz, -vy) - atan2(l2 * sin(bend), l1 + l2 * cos(bend))
    lower = upper + bend
    q[name + "Upper"] = quat(rest1 - upper - parent_pitch)
    q[name + "Lower"] = quat(rest2 - lower - (rest1 - upper))
    q[name + "Ankle"] = quat(rest3 - angle - (rest2 - lower))
    q[name + "Paw"] = quat(toe - (rest3 - angle))


def rotate(pitch, dy, dz):
    return np.array(
        [dy * cos(pitch) - dz * sin(pitch), dy * sin(pitch) + dz * cos(pitch)]
    )


def resting_pose(clip, u):
    q = {}
    sit = float(ramp(u, 0.04, 0.94)) if clip == "SitDown" else 1
    lie = float(ramp(u, 0.05, 0.95)) if clip == "LieDown" else float(clip == "Sleep")
    settled = float(ramp(u, 0.5, 1)) if clip == "LieDown" else lie
    upright = sit * (1 - lie)
    f = 2 * pi * u
    breath = sin(f * 2) if clip in ("Sit", "Sleep") else sin(f)
    # A pair of short strokes, a pause, then a longer stroke.
    groom = clip == "Groom"
    reach = float(ramp(u, 0.02, 0.18) * ramp(u, 0.975, 0.82)) if groom else 0
    lick = (
        sum(
            cos(min(pi / 2, abs(u - center) * pi / width)) ** 2
            for center, width in [(0.255, 0.15), (0.424, 0.164), (0.702, 0.214)]
        )
        if groom
        else 0
    )

    # A short exploratory paw swipe while the other three feet bear weight.
    tap = float(ramp(u, 0.05, 0.46) * ramp(u, 0.96, 0.56)) if clip == "Tap" else 0
    wipe = float(ramp(u, 0.70, 0.8) * ramp(u, 0.96, 0.8)) if groom else 0
    hips = np.array(
        [0.07 - 0.40 * sit + 0.056 * lie + 0.006 * breath * sit, -0.27 - 0.062 * lie]
    )
    spine = -0.55 * upright + 0.036 * lie + 0.019 * breath * sit
    chest = spine - 0.34 * upright + 0.085 * tap + 0.106 * reach + 0.027 * lie
    q["Pelvis"] = [0, *hips]
    q["Spine"] = quat(spine)
    q["Chest"] = quat(chest - spine)
    # The spine joint starts at the middle of the back. Move it with the
    # lumbar curve so the full length of the back supports the seated chest.
    lumbar = rotate(spine, 0.01, 0.27)
    shoulder = hips + lumbar + rotate(spine, 0, 0.34) + rotate(chest, -0.04, 0.07)
    q["SpineOffset"] = [0, *lumbar]
    yaw = (-0.55 + 0.22 * sin(f) + 0.1 * sin(2 * f)) if clip == "Sit" else -0.55
    yaw = yaw * upright * (1 - reach) + 0.326 * reach - 0.68 * lie
    neck = -0.15 + 0.14 * upright + 0.22 * reach + 0.1 * lick + 0.58 * settled
    q["Neck"] = quat(neck - chest, yaw * 0.38)
    q["NeckOffset"] = [
        0,
        0.07 - 0.06 * upright - 0.225 * settled - 0.026 * reach,
        0.17 + 0.153 * reach - 0.075 * lie,
    ]
    q["Head"] = quat(
        0.04 * breath
        + 0.12 * upright
        + 0.24 * tap
        + 0.47 * reach
        + 0.23 * lick
        + 0.06 * settled,
        yaw * 0.62,
        -0.105 * reach + 0.17 * lie + 0.035 * sin(f) * upright,
    )
    q["Tail0Offset"] = [0, 0.13 - 0.10 * sit - 0.052 * lie, -0.085]
    for i in range(5):
        # Fold the plume along the haunch instead of pointing straight up.
        pitch = [-1.82, -0.30, 0.04, 0.14, 0.07][i]
        swing = (0.042 if i < 2 else 0.075) * sin(f - i * 0.4) * (1 - 0.89 * lie)
        q["Tail" + str(i)] = quat(
            pitch * sit + (-0.21 if i == 0 else -0.025) * (1 - sit),
            sit * ([0.73, 0.49, 0.32, 0.19, 0.12][i] + swing),
        )
    for side, sign in [("L", 1), ("R", -1)]:
        twitch = 0.24 * max(0, cos(f + sign * 1.4)) ** 32 if clip == "Sit" else 0
        q["Ear" + side] = quat(twitch + 0.12 * lie, 0, sign * 0.135 * lie)
        for k, front in [("F", True), ("H", False)]:
            name = k + side
            ankle = joints[name + "Paw"] - joints[name + "Ankle"]
            angle = atan2(ankle[2], -ankle[1])
            toe = 0
            if front:
                foot = np.array(
                    [-0.647 + 0.034 * lie, 0.45 - 0.162 * upright + 0.205 * lie]
                )
                angle += 0.86 * lie
                if side == "L":
                    foot += (
                        np.array([0.634 + 0.04 * lick, 0.449 - 0.031 * lick]) * reach
                    )
                    foot += np.array(
                        [0.26 * tap + 0.105 * wipe, 0.39 * tap - 0.046 * wipe]
                    )
                    angle += 1.79 * reach - 0.74 * tap
                    toe = 0.69 * reach + 0.34 * tap
                target = foot - shoulder
            else:
                foot = np.array(
                    [
                        -0.647 + 0.032 * sit + 0.007 * lie,
                        -0.326 + 0.287 * sit - 0.064 * lie,
                    ]
                )
                angle += 1.12 * sit
                target = foot - (hips + np.array([-0.03, 0]))
            bend_leg(q, name, target, angle, toe, chest if front else 0)
    return q


def jump_pose(clip, u):
    # Toe-off is at .30, first contact at .74. The trunk translates in
    # behavior.mjs. Use overlapping weights, not a single full-body pulse.
    up = clip == "JumpUp"

    def pulse(a, b, c):
        return float(ramp(u, a, b) * ramp(u, c, b))

    watch = pulse(0, 0.12, 0.33)
    load = pulse(0.015, 0.19, 0.305)
    extend = pulse(0.17, 0.325, 0.61)
    fly = pulse(0.29, 0.50, 0.715)
    dive = pulse(0.395, 0.70, 0.905)
    absorb = pulse(0.715, 0.808, 0.976)
    haunch = pulse(0.785, 0.883, 1)
    # Chest leads uphill. Downhill the nose and shoulders reach below
    # the rim before the pelvis leaves the support.
    pitch = -0.14 * load - 0.72 * extend if up else 0.305 * watch + 0.25 * extend
    pitch += (0.23 if up else 0.66) * dive + 0.22 * absorb - 0.22 * haunch
    chest = 0.74 * pitch + 0.14 * fly + 0.13 * absorb - 0.08 * extend
    hips = np.array(
        [
            0.07
            - (0.256 if up else 0.118) * load
            + 0.265 * sin(pitch)
            - 0.052 * fly
            - 0.218 * haunch
            - 0.096 * absorb,
            -0.27 - 0.07 * load + 0.035 * fly,
        ]
    )
    lumbar = rotate(pitch, 0.01, 0.27)
    q = {
        "Pelvis": [0, *hips],
        "SpineOffset": [0, *lumbar],
        "Spine": quat(pitch),
        "Chest": quat(chest - pitch),
    }
    shoulder = hips + lumbar + rotate(pitch, 0, 0.34) + rotate(chest, -0.04, 0.07)
    neck = (
        -0.15
        + 0.30 * chest
        + (-0.31 if up else 0.33) * watch
        + 0.12 * fly
        - 0.11 * absorb
    )
    q["Neck"] = quat(neck - chest)
    q["Head"] = quat(-0.18 * neck - 0.03 + 0.09 * dive - 0.1 * haunch)
    for i in range(5):
        delay = 0.018 * i
        stream = pulse(0.055 + delay, 0.347 + delay, 0.71 + delay)
        flick = pulse(0.49 + delay, 0.705 + delay, 0.904 + delay)
        settle = pulse(0.76 + delay, 0.864 + delay, 1.02 + delay)
        q["Tail" + str(i)] = quat(
            (-0.21 if not i else -0.025)
            - (0.66 if not i else 0.065) * stream
            + (0.28 if not i else 0.084) * flick
            - 0.1 * settle,
            0.115 * sin(2 * pi * u - i * 0.53) * fly + 0.075 * haunch,
        )
    for side, sign in [("L", 1), ("R", -1)]:
        q["Ear" + side] = quat(0.19 * fly - 0.07 * watch, 0, sign * 0.08 * extend)
        for k, front in [("F", True), ("H", False)]:
            name = k + side
            ankle = joints[name + "Paw"] - joints[name + "Ankle"]
            angle = atan2(ankle[2], -ankle[1])
            if front:
                # Wrists fold below the chest then unroll. The leading paw
                # takes the weight a fraction before the other one.
                s = u + sign * 0.013
                fold = float(ramp(s, 0.165, 0.353) * ramp(s, 0.65, 0.41))
                stretch = float(ramp(s, 0.385, 0.63) * ramp(s, 0.80, 0.662))
                land = float(ramp(s, 0.635, 0.753) * ramp(s, 0.856, 0.764))
                lift = (0.55 if up else 0.115) * fold + (
                    0.185 if up else -0.016
                ) * stretch
                lift += (
                    0.042 * sign * fly
                    + 0.026 * absorb
                    - (0.077 if up else 0.056) * pulse(0.67, 0.744, 0.787)
                )
                advance = (
                    (0.26 if up else 0.18) * fold
                    + (0.60 if up else 0.48) * stretch
                    + 0.145 * land
                )
                angle += 0.44 * stretch - 0.92 * fold
                toe = 0.78 * fold + 0.19 * stretch
                target = np.array([-0.647 + lift, 0.45 + advance]) - shoulder
            else:
                # Push back through the hocks, trail at full extension,
                # tuck under the abdomen and finally accept the load.
                trail = pulse(0.212, 0.377, 0.62)
                tuck = pulse(0.42, 0.683, 0.868 + sign * 0.012)
                lift = (-0.014 if up else 0.102) * trail + (
                    0.305 if up else 0.43
                ) * tuck
                lift += 0.025 * haunch + 0.024 * load
                angle += 0.58 * load - 0.79 * trail + 0.61 * tuck + 0.44 * haunch
                toe = 0.71 * trail + 0.21 * tuck
                target = np.array(
                    [
                        -0.647 + lift,
                        -0.326 - (0.45 if up else 0.34) * trail + 0.24 * tuck,
                    ]
                ) - (hips + [-0.03, 0])
            bend_leg(q, name, target, angle, toe, chest if front else 0)
    return q


def pose(clip, u):
    if clip in ("JumpUp", "JumpDown"):
        return jump_pose(clip, u)
    if clip in ("SitDown", "Sit", "Groom", "Tap", "LieDown", "Sleep"):
        return resting_pose(clip, u)
    q = {}
    f = 2 * pi * u
    walk = clip == "Walk"
    bob = -0.019 + 0.014 * sin(2 * f) if walk else -0.006 + 0.006 * sin(f)
    q["Pelvis"] = [0, 0.07 + bob, -0.27]
    q["Spine"] = quat()
    q["Chest"] = quat()
    q["Neck"] = quat(-0.15 + 0.055 * sin(f))
    q["Head"] = quat(0.028 * sin(2 * f), -0.12 * sin(f) if clip == "Idle" else 0)
    for i in range(5):
        q["Tail" + str(i)] = quat(
            (-0.43 if i == 0 else -0.05) * (0.5 + 0.16 * sin(f - i * 0.45)),
            (0.25 if i == 0 else 0.072) * sin(f - i * 0.53),
        )
    for side, sign in [("L", 1), ("R", -1)]:
        q["Ear" + side] = quat(
            0.24 * max(0, cos(f + sign * 0.34)) ** 18, 0, 0.04 * sin(f)
        )
        for k, front in [("F", True), ("H", False)]:
            n = k + side
            a, c, d = [joints[n + suffix][1:] for suffix in ["Upper", "Ankle", "Paw"]]
            forward = lift = toe = 0
            angle = atan2(d[1] - c[1], c[0] - d[0])
            if walk or clip == "Turn":
                phase = (u + (0 if front else 0.18) + (0 if sign > 0 else 0.5)) % 1
                stance = 0.62
                r = phase / stance
                swing = max(0, (phase - stance) / (1 - stance))
                forward = (0.22 if walk else 0.039) * (
                    1 - 2 * r if phase < stance else -cos(pi * swing)
                )
                lift = (0.144 if walk else 0.078) * sin(pi * swing) ** 1.4
                angle += (-0.74 if front else -0.36) * sin(pi * swing)
                toe = 0.49 * sin(pi * swing) ** 2
            target = d - a + np.array([lift - bob, forward])
            bend_leg(q, n, target, angle, toe, 0)
    return q


for name, duration in [
    ("Idle", 3.8),
    ("Walk", 0.81),
    ("Turn", 0.8),
    ("Tap", 1.06),
    ("JumpUp", 1.15),
    ("JumpDown", 1.15),
    ("SitDown", 1.65),
    ("Sit", 7.8),
    ("Groom", 4.6),
    ("LieDown", 2.65),
    ("Sleep", 7.2),
]:
    fps = 12 if name in ("Sleep", "Sit") else (60 if name.startswith("Jump") else 30)
    times = np.linspace(0, duration, int(duration * fps) + 1)
    frames = [pose(name, t / duration) for t in times]
    inp = acc(times, "SCALAR")
    sam = []
    ch = []
    for n in frames[0]:
        pos = n == "Pelvis" or n.endswith("Offset")
        ch.append(
            {
                "sampler": len(sam),
                "target": {
                    "node": list(joints).index(n.removesuffix("Offset")) + 1,
                    "path": "translation" if pos else "rotation",
                },
            }
        )
        sam.append(
            {
                "input": inp,
                "output": acc(
                    [frame[n] for frame in frames], "VEC3" if pos else "VEC4"
                ),
            }
        )
    g["animations"].append({"name": name, "samplers": sam, "channels": ch})
g["asset"]["extras"] = {
    "source": "https://mint.gg/free-3d-models/ragdoll-cat",
    "license": "CC0",
    "changes": "Skin, skeleton and custom IK clips",
}
g["buffers"][0]["byteLength"] = len(out)
js = json.dumps(g, separators=(",", ":")).encode()
js += b" " * (-len(js) % 4)
Path("public/workspace/ragdoll.glb").write_bytes(
    struct.pack("<4sIII4s", b"glTF", 2, 28 + len(js) + len(out), len(js), b"JSON")
    + js
    + struct.pack("<I4s", len(out), b"BIN\x00")
    + out
)
