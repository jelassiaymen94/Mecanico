"""Procedurally generate a realistic broadleaf tree and export it as a GLB file.

Usage (headless, no GUI required):
    python tools/blender/generate_realistic_tree.py [output.glb] [--seed N]

or with a Blender install:
    blender -b -P tools/blender/generate_realistic_tree.py -- [output.glb] [--seed N]

How the tree is built
---------------------
* Branching skeleton: a recursive growth model (trunk -> limbs -> branches ->
  twigs) with phyllotactic (golden-angle) placement, a rounded crown envelope,
  smooth random curvature, upward phototropism and gravity droop, and pipe-model
  style radius taper.
* Wood mesh: one continuous tube per branch built with parallel-transport frames
  (no twisting), root flare with buttress ridges, bark noise displacement and a
  handful of surface roots.
* Foliage: thousands of slightly cupped "leaf spray" cards that sample a
  procedurally painted alpha-masked leaf atlas.
* Textures (generated with numpy, embedded in the GLB): tileable bark albedo +
  normal map, leaf atlas with veins and colour variation.
* Fake ambient occlusion baked into vertex colours (darker crown interior and
  trunk base) so the canopy reads with depth in any glTF viewer.

The model stands on the origin, is Y-up once exported (glTF convention) and is
roughly 10 m tall. Everything is deterministic for a given ``--seed``.
"""

import argparse
import math
import random
import sys
import tempfile
from pathlib import Path

import bpy  # must come first: the pip `bpy` wheel registers bmesh/mathutils on import
import numpy as np
from mathutils import Matrix, Vector, noise

DEFAULT_OUTPUT = Path(__file__).resolve().parents[2] / "assets" / "models" / "tree_realistic.glb"
MIN_RADIUS = 0.004
UP = Vector((0.0, 0.0, 1.0))


# --------------------------------------------------------------------------- utils
def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("output", nargs="?", default=str(DEFAULT_OUTPUT))
    parser.add_argument("--seed", type=int, default=11)
    parser.add_argument("--texture-size", type=int, default=1024)
    return parser.parse_args(argv)


def clamp(x, lo=0.0, hi=1.0):
    return lo if x < lo else hi if x > hi else x


def smoothstep(e0, e1, x):
    t = clamp((x - e0) / (e1 - e0))
    return t * t * (3.0 - 2.0 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def random_unit(rng):
    v = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1)))
    return v.normalized() if v.length > 1e-9 else Vector((1, 0, 0))


# ------------------------------------------------------------------ procedural textures
# Arrays are (rows, cols[, channels]) with row 0 at the *bottom*, matching
# Blender's Image.pixels layout, so "v" increases with the row index.
def value_noise(shape, freq, rng):
    """Tileable 2D value noise; ``freq`` = (cells along v, cells along u)."""
    h, w = shape
    fy, fx = freq
    grid = rng.random((fy, fx))
    y = np.arange(h) * fy / h
    x = np.arange(w) * fx / w
    y0 = np.floor(y).astype(int)
    x0 = np.floor(x).astype(int)
    ty = (y - y0)[:, None]
    tx = (x - x0)[None, :]
    ty = ty * ty * (3 - 2 * ty)
    tx = tx * tx * (3 - 2 * tx)
    y1, x1 = (y0 + 1) % fy, (x0 + 1) % fx
    y0, x0 = y0 % fy, x0 % fx
    a = grid[y0][:, x0] * (1 - tx) + grid[y0][:, x1] * tx
    b = grid[y1][:, x0] * (1 - tx) + grid[y1][:, x1] * tx
    return a * (1 - ty) + b * ty


def fbm(shape, freq, octaves, rng, gain=0.5):
    total = np.zeros(shape)
    amp, norm = 1.0, 0.0
    for o in range(octaves):
        total += amp * value_noise(shape, (freq[0] * 2 ** o, freq[1] * 2 ** o), rng)
        norm += amp
        amp *= gain
    return total / norm


def height_to_normal(height, strength):
    """Tangent-space (OpenGL / glTF convention) normal map from a tileable height map."""
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * strength
    n = np.dstack((-dx, -dy, np.ones_like(height)))
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def bark_maps(size, rng):
    shape = (size, size)
    # Long vertical plates separated by narrow fissures, broken by horizontal cracks.
    plates = np.clip(np.abs(2 * fbm(shape, (3, 9), 6, rng) - 1) * 3.2, 0, 1)
    breaks = np.clip(np.abs(2 * fbm(shape, (12, 4), 4, rng) - 1) * 6.0, 0, 1)
    detail = fbm(shape, (24, 24), 4, rng)
    height = plates * (0.72 + 0.28 * breaks) * 0.82 + detail * 0.18
    height = height ** 1.3

    dark = np.array([0.15, 0.115, 0.09])
    light = np.array([0.47, 0.41, 0.35])
    col = dark + (light - dark) * height[..., None]
    mottling = fbm(shape, (4, 4), 4, rng)[..., None]
    col *= 0.88 + 0.24 * mottling
    # Patches of grey-green lichen on the raised plates.
    lichen = np.clip((fbm(shape, (5, 5), 5, rng) - 0.58) * 6, 0, 1) * np.clip(height * 2 - 0.6, 0, 1)
    col = col * (1 - 0.55 * lichen[..., None]) + np.array([0.40, 0.44, 0.30]) * 0.55 * lichen[..., None]

    albedo = np.dstack((np.clip(col, 0, 1), np.ones(shape)))
    normal = np.dstack((height_to_normal(height, size / 90.0), np.ones(shape)))
    return albedo, normal


def leaf_atlas(size, rng):
    """2x2 atlas of leaf sprays; each cell has a stem rising from its bottom centre."""
    cell = size // 2
    rgba = np.zeros((size, size, 4))
    ys, xs = np.mgrid[0:cell, 0:cell]
    px = (xs + 0.5) / cell  # cell space, 0..1, y up
    py = (ys + 0.5) / cell
    grain = fbm((cell, cell), (8, 8), 4, rng)

    for cy in range(2):
        for cx in range(2):
            out = np.zeros((cell, cell, 4))
            hue = rng.uniform(-1, 1)
            base_green = np.array([0.30 + 0.05 * hue, 0.48 + 0.03 * hue, 0.13])

            def paint(color, alpha):
                a = alpha[..., None]
                out[..., :3] = out[..., :3] * (1 - a) + color * a
                out[..., 3:] = out[..., 3:] * (1 - a) + a

            # Stem: gentle curve from the bottom centre towards the top.
            bend = rng.uniform(-0.08, 0.08)
            stem_top = 0.80
            def stem_x(t):
                return 0.5 + bend * math.sin(math.pi * t * 0.8)

            stem_pts = [(stem_x(t), t * stem_top) for t in np.linspace(0, 1, 24)]
            leaves = []
            count = int(rng.integers(5, 8))
            for i in range(count):
                t = lerp(0.18, 0.92, i / (count - 1))
                side = -1 if i % 2 else 1
                angle = math.radians(90 - side * rng.uniform(38, 62))
                length = rng.uniform(0.24, 0.32) * (1.0 - 0.25 * t)
                leaves.append((stem_x(t), t * stem_top, angle, length))
            leaves.append((stem_x(1.0), stem_top, math.radians(90 + rng.uniform(-10, 10)), 0.27))

            # Stem polyline (drawn first so leaves overlap it).
            stem_alpha = np.zeros((cell, cell))
            for (x0, y0), (x1, y1) in zip(stem_pts, stem_pts[1:]):
                dx, dy = x1 - x0, y1 - y0
                t = np.clip(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy), 0, 1)
                dist = np.hypot(px - (x0 + t * dx), py - (y0 + t * dy)) * cell
                width = lerp(3.0, 1.5, y0 / stem_top)
                stem_alpha = np.maximum(stem_alpha, np.clip(width - dist, 0, 1))
            paint(np.array([0.28, 0.22, 0.10]), stem_alpha)

            for (bx, by, angle, length) in leaves:
                ax, ay = math.cos(angle), math.sin(angle)
                dx, dy = px - bx, py - by
                u = (dx * ax + dy * ay) / length - 0.06  # short petiole
                v = (-dx * ay + dy * ax) / length
                width = 0.36 * rng.uniform(0.9, 1.1)
                uc = np.clip(u, 0, 1)
                half = width * np.sin(np.pi * uc ** 0.8) ** 0.9 * (1 - 0.25 * uc)
                # Fine serration along the margin.
                half *= 1 - 0.035 * (0.5 + 0.5 * np.sin(uc * 70))
                edge_px = (half - np.abs(v)) * length * cell
                inside = (u > 0) & (u < 1)
                alpha = np.where(inside, np.clip(edge_px + 0.5, 0, 1), 0.0)
                petiole = (u > -0.06) & (u <= 0.0) & (np.abs(v) * length * cell < 1.2)
                alpha = np.maximum(alpha, petiole.astype(float))

                tone = base_green * rng.uniform(0.82, 1.15)
                if rng.random() < 0.15:  # occasional older / sun-bleached leaf
                    tone = tone * 0.7 + np.array([0.40, 0.40, 0.12]) * 0.3
                rel = np.clip(np.abs(v) / np.maximum(half, 1e-4), 0, 1)
                shade = (0.88 + 0.22 * (1 - rel))[..., None]
                midrib = np.clip(1.3 - np.abs(v) * length * cell / 1.2, 0, 1)
                veins = np.clip((np.cos(2 * np.pi * (uc - np.abs(v) * 1.1) * 9) - 0.82) * 5, 0, 1)
                veins *= (rel < 0.85) * (uc > 0.05)
                col = tone * shade * (0.9 + 0.2 * grain[..., None])
                vein_col = tone * 1.35 + 0.04
                col = col * (1 - 0.5 * midrib[..., None]) + vein_col * 0.5 * midrib[..., None]
                col = col * (1 - 0.25 * veins[..., None]) + vein_col * 0.25 * veins[..., None]
                paint(col, alpha)

            rgba[cy * cell:(cy + 1) * cell, cx * cell:(cx + 1) * cell] = out

    # Bleed leaf colour into transparent texels so mip-mapping does not create dark halos.
    mask = rgba[..., 3] > 0.5
    rgba[~mask, :3] = rgba[mask, :3].mean(axis=0)
    return np.clip(rgba, 0, 1)


def save_image(name, rgba, path, file_format, non_color=False, quality=90):
    h, w = rgba.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=rgba.shape[2] == 4)
    img.pixels.foreach_set(rgba.astype(np.float32).ravel())
    scene = bpy.context.scene
    scene.render.image_settings.file_format = file_format
    scene.render.image_settings.color_mode = "RGBA" if file_format == "PNG" else "RGB"
    scene.render.image_settings.quality = quality
    img.save_render(str(path), scene=scene)
    bpy.data.images.remove(img)
    loaded = bpy.data.images.load(str(path))
    loaded.name = name
    if non_color:
        loaded.colorspace_settings.name = "Non-Color"
    return loaded


# ------------------------------------------------------------------------ skeleton
class Branch:
    def __init__(self, level, points, radii):
        self.level = level
        self.points = points
        self.radii = radii
        self.cum = [0.0]
        for a, b in zip(points, points[1:]):
            self.cum.append(self.cum[-1] + (b - a).length)
        self.children = []
        self.is_root = False

    @property
    def length(self):
        return self.cum[-1]

    def sample(self, t):
        """Position, tangent and radius at arc-length fraction ``t``."""
        s = clamp(t) * self.length
        for i in range(1, len(self.cum)):
            if self.cum[i] >= s or i == len(self.cum) - 1:
                seg = self.cum[i] - self.cum[i - 1]
                f = clamp((s - self.cum[i - 1]) / seg) if seg > 0 else 0.0
                p = self.points[i - 1].lerp(self.points[i], f)
                d = (self.points[i] - self.points[i - 1]).normalized()
                r = lerp(self.radii[i - 1], self.radii[i], f)
                return p, d, r


def grow(rng, level, start, direction, length, nseg, r0, tip_ratio, curve, tropism):
    """Grow a smooth, randomly curving path. ``tropism(f)`` returns a bias vector."""
    pts = [start.copy()]
    d = direction.normalized()
    seg = length / nseg
    bend = Vector((0, 0, 0))
    for i in range(nseg):
        bend = bend * 0.65 + random_unit(rng) * curve
        d = (d + bend + tropism(i / nseg)).normalized()
        pts.append(pts[-1] + d * seg)
    radii = [max(MIN_RADIUS, r0 * (1 - (i / nseg) * (1 - tip_ratio)) ** 1.1) for i in range(nseg + 1)]
    return Branch(level, pts, radii)


def child_direction(parent_dir, roll, down):
    side = parent_dir.orthogonal().normalized()
    side = Matrix.Rotation(roll, 3, parent_dir) @ side
    return (parent_dir * math.cos(down) + side * math.sin(down)).normalized()


def crown_profile(tp):
    """Relative limb length along the crown (0 = lowest limb, 1 = top): rounded crown."""
    return 0.45 + 0.55 * math.sin(math.pi * (0.12 + 0.88 * tp) ** 0.85)


def build_skeleton(rng):
    trunk_len = 7.5
    trunk = grow(rng, 0, Vector((0, 0, -0.05)), Vector((0.03, 0.02, 1.0)), trunk_len, 44,
                 r0=0.30, tip_ratio=0.12, curve=0.022, tropism=lambda f: Vector((0, 0, 0.02)))
    branches = [trunk]

    roll = rng.uniform(0, math.tau)
    limb_count, t_lo, t_hi = 42, 0.33, 0.97
    max_limb = trunk_len * 0.78
    for i in range(limb_count):
        t = lerp(t_lo, t_hi, (i + rng.uniform(0.0, 0.7)) / limb_count)
        tp = (t - t_lo) / (t_hi - t_lo)
        roll += math.radians(137.5 + rng.uniform(-18, 18))
        p, d, r = trunk.sample(t)
        down = math.radians(lerp(66, 28, tp ** 0.9) + rng.gauss(0, 7))
        length = max_limb * crown_profile(tp) * rng.uniform(0.8, 1.12) * (1 - 0.35 * tp)
        limb = grow(rng, 1, p, child_direction(d, roll, down), length, 11,
                    r0=r * rng.uniform(0.55, 0.72), tip_ratio=0.12, curve=0.07,
                    tropism=lambda f: Vector((0, 0, 0.06 - 0.14 * f)))
        trunk.children.append(limb)
        branches.append(limb)

        n2 = max(5, int(17 * limb.length / max_limb))
        roll2 = rng.uniform(0, math.tau)
        for j in range(n2):
            t2 = lerp(0.14, 1.0, (j + rng.uniform(0, 0.8)) / n2)
            roll2 += math.radians(137.5 + rng.uniform(-25, 25))
            p2, d2, r2 = limb.sample(t2)
            down2 = math.radians(lerp(55, 32, t2) + rng.gauss(0, 9))
            len2 = max(0.45, limb.length * 0.42 * (1 - 0.55 * t2) * rng.uniform(0.75, 1.2))
            br = grow(rng, 2, p2, child_direction(d2, roll2, down2), len2, 6,
                      r0=max(MIN_RADIUS, r2 * rng.uniform(0.55, 0.72)), tip_ratio=0.2, curve=0.11,
                      tropism=lambda f: Vector((0, 0, 0.05 - 0.08 * f)))
            limb.children.append(br)
            branches.append(br)

            n3 = max(3, int(6.5 * br.length))
            roll3 = rng.uniform(0, math.tau)
            for k in range(n3):
                t3 = lerp(0.15, 1.0, (k + rng.uniform(0, 0.8)) / n3)
                roll3 += math.radians(137.5 + rng.uniform(-30, 30))
                p3, d3, r3 = br.sample(t3)
                len3 = rng.uniform(0.28, 0.5) * (1 - 0.35 * t3)
                tw = grow(rng, 3, p3, child_direction(d3, roll3, math.radians(rng.uniform(35, 60))),
                          len3, 3, r0=max(MIN_RADIUS, r3 * 0.6), tip_ratio=0.5, curve=0.12,
                          tropism=lambda f: Vector((0, 0, 0.04)))
                br.children.append(tw)
                branches.append(tw)

    # Buttress roots: emerge from the flare, sweep down and run just under the soil.
    count = 7
    for i in range(count):
        ang = i * math.tau / count + rng.uniform(-0.25, 0.25)
        reach = rng.uniform(1.3, 2.1)
        rise = rng.uniform(0.45, 0.7)
        wiggle = rng.uniform(-0.25, 0.25)
        pts, radii = [], []
        for k in range(17):
            s_ = k / 16
            a = ang + wiggle * s_ * s_
            dist = 0.01 + reach * s_  # starts on the trunk axis: no visible seam
            z = rise * math.exp(-s_ * 5.0) - 0.5 * s_ ** 2  # sinks into the soil halfway out
            pts.append(Vector((math.cos(a) * dist, math.sin(a) * dist, z)))
            radii.append(0.2 * (1 - s_) ** 1.1 + 0.03)
        root = Branch(0, pts, radii)
        root.is_root = True
        branches.append(root)
    return branches


# -------------------------------------------------------------------------- meshes
class MeshData:
    def __init__(self):
        self.verts = []
        self.faces = []
        self.uvs = []  # per face, list of (u, v) matching the face's vertex order
        self.colors = []  # per vertex AO value


def tube(mesh, branch, sides, u_repeat, v_scale, displace):
    """Append a tapered tube that follows ``branch`` using parallel-transport frames."""
    pts, radii = branch.points, branch.radii
    tangents = []
    for i in range(len(pts)):
        a = pts[max(i - 1, 0)]
        b = pts[min(i + 1, len(pts) - 1)]
        tangents.append((b - a).normalized())
    normal = tangents[0].orthogonal().normalized()
    base = len(mesh.verts)
    for i, (p, t, r) in enumerate(zip(pts, tangents, radii)):
        if i > 0:
            normal = tangents[i - 1].rotation_difference(t) @ normal
            normal = (normal - t * normal.dot(t)).normalized()
        binormal = t.cross(normal)
        for j in range(sides):
            ang = math.tau * j / sides
            radial = normal * math.cos(ang) + binormal * math.sin(ang)
            rr = r * displace(p, radial, ang, branch.cum[i])
            mesh.verts.append(p + radial * rr)
    for i in range(len(pts) - 1):
        v0 = branch.cum[i] * v_scale
        v1 = branch.cum[i + 1] * v_scale
        for j in range(sides):
            jn = (j + 1) % sides
            a, b = base + i * sides + j, base + i * sides + jn
            c, d = base + (i + 1) * sides + jn, base + (i + 1) * sides + j
            mesh.faces.append((a, b, c, d))
            u0, u1 = j / sides * u_repeat, (j + 1) / sides * u_repeat
            mesh.uvs.append(((u0, v0), (u1, v0), (u1, v1), (u0, v1)))
    # Close the tip so thin branch ends are not open.
    tip = base + (len(pts) - 1) * sides
    mesh.faces.append(tuple(tip + j for j in range(sides)))
    mesh.uvs.append(tuple((0.5, branch.cum[-1] * v_scale) for _ in range(sides)))


def build_wood(branches):
    mesh = MeshData()
    sides_by_level = {0: 36, 1: 12, 2: 6, 3: 3}

    def trunk_displace(p, radial, ang, s):
        z = p.z
        flare = 1 + 0.6 * math.exp(-max(z, 0) / 0.5)
        ridges = 1 + 0.22 * math.exp(-max(z, 0) / 0.7) * max(0.0, math.cos(6 * ang + 0.7)) ** 2
        bark = 1 + 0.035 * noise.noise(Vector((radial.x * 3, radial.y * 3, s * 1.5)))
        return flare * ridges * bark

    def limb_displace(p, radial, ang, s):
        return 1 + 0.03 * noise.noise(Vector((radial.x * 2 + p.x, radial.y * 2 + p.y, s * 2)))

    for br in branches:
        if br.level == 0 and not br.is_root:
            disp = trunk_displace
        elif br.level <= 1:
            disp = limb_displace
        else:
            disp = lambda *a: 1.0
        circumference = math.tau * br.radii[0]
        u_rep = max(1, round(circumference / 0.6))
        sides = sides_by_level[br.level] if not br.is_root else 16
        tube(mesh, br, sides, u_rep, 1.0 / 0.9 if br.level < 2 else 1.0 / 0.3, disp)
    return mesh


def build_foliage(branches, rng):
    mesh = MeshData()
    anchors = []
    for br in branches:
        if br.level == 3:
            n = max(2, int(br.length * 8))
            anchors += [(br, lerp(0.25, 1.0, (k + rng.random() * 0.5) / n)) for k in range(n)]
            anchors.append((br, 1.0))
        elif br.level == 2:
            anchors += [(br, rng.uniform(0.65, 1.0)) for _ in range(3)]

    centre = sum((br.sample(t)[0] for br, t in anchors), Vector()) / len(anchors)
    for br, t in anchors:
        p, d, _ = br.sample(t)
        outward = (p - centre)
        outward.z *= 0.5
        outward = outward.normalized() if outward.length > 1e-6 else UP
        axis = (d * 0.55 + outward * 0.4 + random_unit(rng) * 0.35 + UP * 0.1).normalized()
        # Leaf sprays tend to present their face to the sky.
        face = UP - axis * UP.dot(axis)
        face = face.normalized() if face.length > 1e-3 else axis.orthogonal().normalized()
        face = Matrix.Rotation(rng.uniform(-0.5, 0.5), 3, axis) @ face
        side = axis.cross(face).normalized()
        size = rng.uniform(0.32, 0.46)
        cx, cy = rng.randrange(2), rng.randrange(2)
        cup = rng.uniform(0.08, 0.18)
        droop = rng.uniform(0.05, 0.18)
        base = len(mesh.verts)
        for yi, y in enumerate((0.0, 0.5, 1.0)):
            for xi, x in enumerate((-1.0, 0.0, 1.0)):
                pos = p + axis * (y * size) + side * (x * size * 0.5)
                pos += face * (abs(x) * cup * size)  # cupped across the spray
                pos += Vector((0, 0, -1)) * (y * y * droop * size)  # tip droops
                mesh.verts.append(pos)
        for yi in range(2):
            for xi in range(2):
                a = base + yi * 3 + xi
                mesh.faces.append((a, a + 1, a + 4, a + 3))
                uv = lambda X, Y: ((cx + X / 2) * 0.5, (cy + Y / 2) * 0.5)
                mesh.uvs.append((uv(xi, yi), uv(xi + 1, yi), uv(xi + 1, yi + 1), uv(xi, yi + 1)))
    return mesh


def apply_ao(meshes, leaf_mesh):
    """Bake fake ambient occlusion into vertex colours from the crown envelope."""
    pts = np.array([tuple(v) for v in leaf_mesh.verts])
    centre = pts.mean(axis=0)
    radii = np.maximum(np.percentile(np.abs(pts - centre), 95, axis=0), 0.5)
    for m, floor in meshes:
        arr = np.array([tuple(v) for v in m.verts])
        q = np.linalg.norm((arr - centre) / radii, axis=1)
        ao = floor + (1 - floor) * np.clip((q - 0.15) / 0.85, 0, 1) ** 1.2
        ao *= 0.88 + 0.12 * np.clip((arr[:, 2] - centre[2]) / radii[2] * 0.5 + 0.5, 0, 1)
        ao *= 0.65 + 0.35 * np.clip(arr[:, 2] / 0.6, 0, 1)  # contact shadow at the base
        m.colors = np.clip(ao, 0, 1)


def to_object(md, name, material):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in md.verts], [], md.faces)
    uv_layer = mesh.uv_layers.new(name="UVMap")
    uv_layer.data.foreach_set("uv", [c for face in md.uvs for uv in face for c in uv])
    col = mesh.color_attributes.new("AO", "BYTE_COLOR", "POINT")
    ao = np.asarray(md.colors, dtype=np.float32)
    rgba = np.column_stack((ao, ao, ao, np.ones_like(ao)))
    col.data.foreach_set("color", rgba.ravel())
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.validate()
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


# ------------------------------------------------------------------------ materials
def _base_material(name, albedo, roughness):
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:  # Blender < 5.0 creates materials without nodes
        mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = roughness
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = albedo
    ao = nodes.new("ShaderNodeVertexColor")
    ao.layer_name = "AO"
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1.0
    links.new(tex.outputs["Color"], mix.inputs[6])
    links.new(ao.outputs["Color"], mix.inputs[7])
    links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    return mat, nodes, links, bsdf, tex


def bark_material(albedo, normal):
    mat, nodes, links, bsdf, _ = _base_material("Bark", albedo, 0.92)
    ntex = nodes.new("ShaderNodeTexImage")
    ntex.image = normal
    nmap = nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 1.0
    links.new(ntex.outputs["Color"], nmap.inputs["Color"])
    links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    mat.use_backface_culling = True  # closed tubes: single-sided in glTF
    return mat


def leaf_material(atlas):
    mat, nodes, links, bsdf, tex = _base_material("Leaves", atlas, 0.55)
    clip = nodes.new("ShaderNodeMath")  # Round => glTF alphaMode MASK (cutoff 0.5)
    clip.operation = "ROUND"
    links.new(tex.outputs["Alpha"], clip.inputs[0])
    links.new(clip.outputs[0], bsdf.inputs["Alpha"])
    mat.use_backface_culling = False
    return mat


# ------------------------------------------------------------------------- pipeline
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    vs = bpy.context.scene.view_settings
    vs.view_transform = "Standard"  # write texture pixels without tone mapping
    vs.look = "None"
    vs.exposure = 0.0
    vs.gamma = 1.0


def build_tree(seed, texture_size, workdir):
    rng = random.Random(seed)
    np_rng = np.random.default_rng(seed)

    albedo, normal = bark_maps(texture_size, np_rng)
    atlas = leaf_atlas(texture_size, np_rng)
    bark_albedo = save_image("bark_albedo", albedo, workdir / "bark_albedo.jpg", "JPEG")
    bark_normal = save_image("bark_normal", normal, workdir / "bark_normal.jpg", "JPEG", non_color=True)
    leaf_tex = save_image("leaf_atlas", atlas, workdir / "leaf_atlas.png", "PNG")

    branches = build_skeleton(rng)
    wood = build_wood(branches)
    foliage = build_foliage(branches, rng)
    apply_ao([(wood, 0.6), (foliage, 0.58)], foliage)

    root = bpy.data.objects.new("Tree", None)
    bpy.context.scene.collection.objects.link(root)
    objs = [to_object(wood, "Trunk", bark_material(bark_albedo, bark_normal)),
            to_object(foliage, "Foliage", leaf_material(leaf_tex))]
    for o in objs:
        o.parent = root
    return objs, branches


def export_glb(path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_yup=True,
                              export_image_format="AUTO", export_vertex_color="MATERIAL")
    return path


def main():
    args = parse_args()
    reset_scene()
    with tempfile.TemporaryDirectory() as tmp:
        objs, branches = build_tree(args.seed, args.texture_size, Path(tmp))
        out = export_glb(args.output)
    tris = sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons)
    leaves = sum(len(o.data.polygons) // 4 for o in objs if o.name == "Foliage")
    print(f"Exported {out} ({out.stat().st_size / 1e6:.1f} MB, {len(branches)} branches, "
          f"{leaves} leaf sprays, ~{tris} triangles)")


if __name__ == "__main__":
    main()
