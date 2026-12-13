"""Reconstruct a full-body, textured 3D model (GLB) from a turnaround sheet.

Usage (headless):
    python tools/blender/multiview_to_3d.py sheet.jpg [output.glb] [--height 1.78]

The sheet holds four views of the same subject on a plain background, left to
right: FRONT, THREE-QUARTER, SIDE (facing right), BACK - as produced by
character turnaround / studio photo sets. Requires (same Python as ``bpy``):
torch (CPU), transformers, pillow, scipy, scikit-image.

Pipeline
--------
1. Views: the subject is segmented against a per-row background model; the four
   largest components are the views (labels/text are ignored). Each view is
   normalised to the subject height; the vertical axis is the torso centroid.
2. Silhouette carving (visual hull): a voxel grid is intersected with the
   orthographic extrusion of every silhouette (front 0, side 90, back 180). The
   three-quarter angle is not assumed: it is searched by re-projecting the hull
   and maximising silhouette IoU, then that view carves the hull too.
3. Depth carving: Depth Anything V2 predicts relative depth per view; it is
   affinely fitted to the hull's visible surface and voxels in front of the
   predicted surface are removed - this rounds the cross-sections the hull alone
   cannot recover (chest, face, back, folds).
4. Surface: the occupancy is smoothed and meshed with marching cubes, then
   decimated.
5. Texture: every view is projected onto the surface, weighted by how frontally
   it sees each point and masked by a per-view z-buffer visibility test, then
   baked into a single UV texture with Cycles.
"""

import argparse
import copy
import math
import sys
import tempfile
from pathlib import Path

import bpy  # must come first: the pip `bpy` wheel registers bmesh/mathutils on import
import numpy as np
from PIL import Image
from scipy import ndimage

DEPTH_MODEL = "depth-anything/Depth-Anything-V2-Small-hf"
VIEW_NAMES = ("front", "three_quarter", "side", "back")


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("sheet")
    parser.add_argument("output", nargs="?")
    parser.add_argument("--height", type=float, default=1.78, help="subject height in metres")
    parser.add_argument("--voxel", type=float, default=0.005, help="voxel size in metres")
    parser.add_argument("--faces", type=int, default=220000, help="target triangle count")
    parser.add_argument("--texture", type=int, default=4096, help="baked texture size")
    parser.add_argument("--no-depth", action="store_true", help="silhouette carving only")
    return parser.parse_args(argv)


# ------------------------------------------------------------------------ views
class View:
    def __init__(self, mask, height_m):
        rows, cols = np.where(mask)
        self.mask = mask
        self.top, self.bottom = rows.min(), rows.max()
        self.left, self.right = cols.min(), cols.max()
        self.mpp = height_m / (self.bottom - self.top)
        h = self.bottom - self.top
        torso = mask[int(self.top + 0.22 * h):int(self.top + 0.5 * h)]
        self.cx = float(np.nonzero(torso)[1].mean())
        self.angle = None
        self.disparity = None
        self.mirror = False  # virtual view: the opposite side, assumed symmetric
        self.weight = 1.0

    def project(self, x, y, z):
        """Orthographic projection of world points -> (row, col) floats."""
        c, s = math.cos(self.angle), math.sin(self.angle)
        u = x * c - y * s  # right vector (cos, -sin, 0)
        if self.mirror:
            u = -u
        return self.bottom - z / self.mpp, self.cx + u / self.mpp

    def depth_along(self, x, y):
        """Distance along the viewing direction (sin, cos, 0): smaller = closer."""
        return x * math.sin(self.angle) + y * math.cos(self.angle)

    def sample_mask(self, row, col):
        r = np.round(row).astype(int)
        c = np.round(col).astype(int)
        h, w = self.mask.shape
        ok = (r >= 0) & (r < h) & (c >= 0) & (c < w)
        out = np.zeros(r.shape, bool)
        out[ok] = self.mask[r[ok], c[ok]]
        return out


def find_views(rgb, height_m):
    # Per-row background (handles gradients). Subjects can cover >50% of a row, so use
    # a bright percentile rather than the median: the backdrop is the brightest thing.
    bg = np.percentile(rgb, 85, axis=1, keepdims=True)
    dist = np.linalg.norm(rgb - bg, axis=2)
    fg = ndimage.binary_opening(dist > 24, iterations=2)
    labels, n = ndimage.label(fg)
    sizes = ndimage.sum(fg, labels, range(1, n + 1))
    views = []
    for k in np.argsort(sizes)[::-1][:4]:
        comp = labels == k + 1
        # The soft floor shadow around the feet is low-contrast: near the bottom keep
        # only clearly contrasting pixels so the soles (not the shadow) end the mask.
        rows = np.nonzero(comp.any(axis=1))[0]
        foot = int(rows[-1] - 0.1 * (rows[-1] - rows[0]))
        comp[foot:] &= ndimage.binary_opening(dist[foot:] > 45, iterations=1)
        lab, nl = ndimage.label(comp)
        if nl > 1:
            comp = lab == 1 + int(np.argmax(ndimage.sum(comp, lab, range(1, nl + 1))))
        # Fill only small holes (texture noise); keep real gaps such as arm/torso.
        holes, nh = ndimage.label(ndimage.binary_fill_holes(comp) & ~comp)
        if nh:
            hs = ndimage.sum(holes > 0, holes, range(1, nh + 1))
            comp |= np.isin(holes, 1 + np.where(hs < 400)[0])
        views.append(View(comp, height_m))
    if len(views) < 4:
        raise SystemExit("Expected four views on a plain background")
    views.sort(key=lambda v: v.left)
    for v, a in zip(views, (0.0, None, 90.0, 180.0)):
        v.angle = None if a is None else math.radians(a)
    return views


# ------------------------------------------------------------------------- hull
class Grid:
    def __init__(self, vox, height_m):
        self.vox = vox
        self.xs = np.arange(-0.55, 0.55, vox)
        self.ys = np.arange(-0.45, 0.45, vox)
        self.zs = np.arange(0.0, height_m + 0.03, vox)
        self.shape = (len(self.xs), len(self.ys), len(self.zs))


def carve_silhouette(occ, grid, view):
    X, Y = np.meshgrid(grid.xs, grid.ys, indexing="ij")
    for k, z in enumerate(grid.zs):
        if occ[:, :, k].any():
            row, col = view.project(X, Y, np.full_like(X, z))
            occ[:, :, k] &= view.sample_mask(row, col)
    return occ


def reprojected_iou(occ, grid, view, angle):
    view.angle = angle
    ix, iy, iz = np.nonzero(occ)
    row, col = view.project(grid.xs[ix], grid.ys[iy], grid.zs[iz])
    r = np.clip(np.round(row).astype(int), 0, view.mask.shape[0] - 1)
    c = np.clip(np.round(col).astype(int), 0, view.mask.shape[1] - 1)
    sil = np.zeros_like(view.mask)
    sil[r, c] = True
    sil = ndimage.binary_closing(sil, iterations=2)
    return (sil & view.mask).sum() / (sil | view.mask).sum()


def find_angle(occ, grid, view):
    coarse = occ[::2, ::2, ::2]
    g2 = Grid(grid.vox * 2, 0)
    g2.xs, g2.ys, g2.zs = grid.xs[::2], grid.ys[::2], grid.zs[::2]
    best = max(np.arange(15, 76, 2.5), key=lambda a: reprojected_iou(coarse, g2, view, math.radians(a)))
    view.angle = math.radians(best)
    return best


# ------------------------------------------------------------------------ depth
def estimate_disparity(views, rgb):
    from transformers import pipeline
    import torch

    pipe = pipeline("depth-estimation", model=DEPTH_MODEL, device="cpu")
    for v in views:
        r0, r1 = max(v.top - 10, 0), v.bottom + 10
        c0, c1 = max(v.left - 10, 0), v.right + 10
        crop = Image.fromarray(rgb[r0:r1, c0:c1].astype(np.uint8))
        pred = pipe(crop)["predicted_depth"]
        pred = torch.nn.functional.interpolate(pred.reshape(1, 1, *pred.shape[-2:]),
                                               size=(crop.height, crop.width), mode="bicubic")
        full = np.full(v.mask.shape, np.nan)
        full[r0:r0 + crop.height, c0:c0 + crop.width] = pred.squeeze().numpy()
        v.disparity = ndimage.gaussian_filter(np.nan_to_num(full), 1.0)


def carve_depth(occ, grid, view, tol=0.012, max_carve=0.12, smooth_m=0.012):
    """Remove voxels in front of the (affinely fitted) predicted depth surface."""
    ix, iy, iz = np.nonzero(occ)
    x, y, z = grid.xs[ix], grid.ys[iy], grid.zs[iz]
    t = view.depth_along(x, y)
    row, col = view.project(x, y, z)
    bu_raw = np.round((col - view.cx) * view.mpp / grid.vox).astype(int)
    offset = bu_raw.min()
    bu = bu_raw - offset
    zbuf = np.full((bu.max() + 1, len(grid.zs)), np.inf)
    np.minimum.at(zbuf, (bu, iz), t)

    # Sample the disparity at each bin centre; keep bins well inside the silhouette.
    bins_u, bins_z = np.nonzero(np.isfinite(zbuf))
    u_m = (bins_u + offset) * grid.vox
    brow = view.bottom - grid.zs[bins_z] / view.mpp
    bcol = view.cx + u_m / view.mpp
    inner = ndimage.binary_erosion(view.mask, iterations=6)
    r = np.clip(np.round(brow).astype(int), 0, view.mask.shape[0] - 1)
    c = np.clip(np.round(bcol).astype(int), 0, view.mask.shape[1] - 1)
    ok = inner[r, c]
    disp = view.disparity[r, c]
    th = zbuf[bins_u, bins_z]
    a, b = np.polyfit(disp[ok], th[ok], 1)
    for _ in range(3):  # robust refit
        res = th[ok] - (a * disp[ok] + b)
        keep = np.abs(res) < 2.0 * res.std() + 1e-6
        a, b = np.polyfit(disp[ok][keep], th[ok][keep], 1)
    if a >= 0:
        print(f"  depth fit rejected for view at {math.degrees(view.angle):.0f} deg")
        return occ
    # Smooth the predicted surface (normalised convolution over valid bins): per-slice
    # noise in the depth estimate otherwise shows up as horizontal terraces.
    val = np.zeros_like(zbuf)
    wgt = np.zeros_like(zbuf)
    val[bins_u[ok], bins_z[ok]] = a * disp[ok] + b
    wgt[bins_u[ok], bins_z[ok]] = 1.0
    sigma = smooth_m / grid.vox
    val = ndimage.gaussian_filter(val, sigma)
    wgt = ndimage.gaussian_filter(wgt, sigma)
    pred = np.full_like(zbuf, -np.inf)
    valid = np.zeros_like(wgt, bool)
    valid[bins_u[ok], bins_z[ok]] = True
    pred[valid] = val[valid] / np.maximum(wgt[valid], 1e-6)
    pred = np.minimum(pred, zbuf + max_carve)  # never carve deeper than max_carve
    carve = t < pred[bu, iz] - tol
    occ[ix[carve], iy[carve], iz[carve]] = False
    print(f"  view {math.degrees(view.angle):5.1f} deg: carved {carve.sum()} voxels")
    return occ


def reconstruct_volume(views, grid, use_depth, rgb):
    occ = np.ones(grid.shape, bool)
    for v in (views[0], views[2], views[3]):
        carve_silhouette(occ, grid, v)
    angle = find_angle(occ, grid, views[1])
    print(f"Three-quarter view angle: {angle:.1f} deg")
    carve_silhouette(occ, grid, views[1])
    if use_depth:
        estimate_disparity(views, rgb)
        for v in views:
            carve_depth(occ, grid, v)
        # Depth carving can open small holes and leave thin fins: close, then open.
        occ = ndimage.binary_closing(occ, iterations=2)
    occ = ndimage.binary_opening(occ, iterations=2)
    labels, n = ndimage.label(occ)
    if n > 1:
        sizes = ndimage.sum(occ, labels, range(1, n + 1))
        occ = labels == 1 + int(np.argmax(sizes))
    return occ


def volume_to_mesh(occ, grid):
    from skimage import measure

    field = ndimage.gaussian_filter(np.pad(occ, 2).astype(np.float32), 1.6)
    verts, faces, _, _ = measure.marching_cubes(field, 0.5)
    verts = (verts - 2) * grid.vox + np.array([grid.xs[0], grid.ys[0], grid.zs[0]])
    return verts, faces


# ---------------------------------------------------------------------- blender
def make_object(verts, faces, target_faces):
    mesh = bpy.data.meshes.new("Body")
    mesh.from_pydata(verts.tolist(), [], faces.tolist())
    mesh.validate()
    obj = bpy.data.objects.new("Body", mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    if len(faces) > target_faces:
        mod = obj.modifiers.new("Decimate", "DECIMATE")
        mod.ratio = target_faces / len(faces)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth()
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.002)
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def visibility(obj, views, bin_m=0.008, tol=0.02):
    """Per-vertex, per-view visibility from an orthographic z-buffer of the mesh."""
    me = obj.data
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    n_groups = (len(views) + 3) // 4
    vis = np.zeros((len(co), 4 * n_groups), np.float32)
    for i, v in enumerate(views):
        c, s = math.cos(v.angle), math.sin(v.angle)
        u = co[:, 0] * c - co[:, 1] * s
        t = v.depth_along(co[:, 0], co[:, 1])
        bu = np.round(u / bin_m).astype(int)
        bz = np.round(co[:, 2] / bin_m).astype(int)
        bu -= bu.min()
        bz -= bz.min()
        zbuf = np.full((bu.max() + 2, bz.max() + 2), np.inf)
        np.minimum.at(zbuf, (bu, bz), t)
        zbuf = ndimage.minimum_filter(zbuf, size=2)  # close pin-holes between vertices
        vis[:, i] = (t <= zbuf[bu, bz] + tol).astype(np.float32)
    for g in range(n_groups):
        attr = me.color_attributes.new(f"VIS{g}", "FLOAT_COLOR", "POINT")
        attr.data.foreach_set("color", np.ascontiguousarray(vis[:, 4 * g:4 * g + 4]).ravel())
    return vis


def projection_material(sheet_img, views, size):
    """Emission shader blending the four projected views (used only for baking)."""
    mat = bpy.data.materials.new("Projection")
    if mat.node_tree is None:
        mat.use_nodes = True
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    nodes.clear()
    H, W = sheet_img.size[1], sheet_img.size[0]
    geo = nodes.new("ShaderNodeNewGeometry")
    sep_p = nodes.new("ShaderNodeSeparateXYZ")
    links.new(geo.outputs["Position"], sep_p.inputs[0])
    vis_ch = []
    for g in range((len(views) + 3) // 4):
        vis = nodes.new("ShaderNodeVertexColor")
        vis.layer_name = f"VIS{g}"
        vis_sep = nodes.new("ShaderNodeSeparateColor")
        links.new(vis.outputs["Color"], vis_sep.inputs[0])
        vis_ch += [vis_sep.outputs[0], vis_sep.outputs[1], vis_sep.outputs[2], vis.outputs["Alpha"]]

    def math_node(op, a, b=None, value=None):
        n = nodes.new("ShaderNodeMath")
        n.operation = op
        for k, x in enumerate((a, b)):
            if x is None:
                continue
            if isinstance(x, (int, float)):
                n.inputs[k].default_value = x
            else:
                links.new(x, n.inputs[k])
        return n.outputs[0]

    acc_col, acc_w = None, None
    for i, v in enumerate(views):
        c, s = math.cos(v.angle), math.sin(v.angle)
        # Image UV of the projected position.
        u_dot = nodes.new("ShaderNodeVectorMath")
        u_dot.operation = "DOT_PRODUCT"
        links.new(geo.outputs["Position"], u_dot.inputs[0])
        u_dot.inputs[1].default_value = (c, -s, 0.0)
        u = math_node("MULTIPLY_ADD", u_dot.outputs["Value"], (-1.0 if v.mirror else 1.0) / (v.mpp * W))
        u.node.inputs[2].default_value = (v.cx + 0.5) / W
        vv = math_node("MULTIPLY_ADD", sep_p.outputs["Z"], 1.0 / (v.mpp * H))
        vv.node.inputs[2].default_value = 1.0 - (v.bottom + 0.5) / H
        uvw = nodes.new("ShaderNodeCombineXYZ")
        links.new(u, uvw.inputs[0])
        links.new(vv, uvw.inputs[1])
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = sheet_img
        tex.interpolation = "Cubic"
        tex.extension = "EXTEND"
        links.new(uvw.outputs[0], tex.inputs["Vector"])
        # Weight: frontal-ness ^ 3 x visibility (+ tiny fallback).
        n_dot = nodes.new("ShaderNodeVectorMath")
        n_dot.operation = "DOT_PRODUCT"
        links.new(geo.outputs["Normal"], n_dot.inputs[0])
        n_dot.inputs[1].default_value = (-math.sin(v.angle), -math.cos(v.angle), 0.0)
        facing = math_node("MAXIMUM", n_dot.outputs["Value"], 0.0)
        w = math_node("MULTIPLY", math_node("POWER", facing, 3.0), v.weight)
        w = math_node("MULTIPLY_ADD", w, vis_ch[i])
        w.node.inputs[2].default_value = 0.0
        # Faces no view sees frontally (soles, crown) still get the nearest projection.
        fb = math_node("MULTIPLY", math_node("ADD", facing, 0.05), 1e-3 * (0.0 if v.mirror else 1.0))
        w = math_node("ADD", w, math_node("MULTIPLY", fb, math_node("ADD", vis_ch[i], 0.01)))
        scaled = nodes.new("ShaderNodeVectorMath")
        scaled.operation = "SCALE"
        links.new(tex.outputs["Color"], scaled.inputs[0])
        links.new(w, scaled.inputs["Scale"])
        if acc_col is None:
            acc_col, acc_w = scaled.outputs[0], w
        else:
            add = nodes.new("ShaderNodeVectorMath")
            add.operation = "ADD"
            links.new(acc_col, add.inputs[0])
            links.new(scaled.outputs[0], add.inputs[1])
            acc_col, acc_w = add.outputs[0], math_node("ADD", acc_w, w)
    inv = math_node("DIVIDE", 1.0, math_node("MAXIMUM", acc_w, 1e-6))
    final = nodes.new("ShaderNodeVectorMath")
    final.operation = "SCALE"
    links.new(acc_col, final.inputs[0])
    links.new(inv, final.inputs["Scale"])
    emit = nodes.new("ShaderNodeEmission")
    links.new(final.outputs[0], emit.inputs["Color"])
    out = nodes.new("ShaderNodeOutputMaterial")
    links.new(emit.outputs[0], out.inputs["Surface"])
    target = nodes.new("ShaderNodeTexImage")
    target.image = bpy.data.images.new("BodyTexture", size, size)
    nodes.active = target
    return mat, target.image


def bake_texture(obj, sheet_img, views, size, path):
    mat, img = projection_material(sheet_img, views, size)
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 4
    scene.render.bake.margin = 6
    bpy.ops.object.bake(type="EMIT")
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 90
    img.save_render(str(path), scene=scene)
    baked = bpy.data.images.load(str(path))

    final = bpy.data.materials.new("Body")
    if final.node_tree is None:
        final.use_nodes = True
    bsdf = final.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.8
    tex = final.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = baked
    final.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    final.use_backface_culling = True
    obj.data.materials.clear()
    obj.data.materials.append(final)
    for name in [a.name for a in obj.data.color_attributes if a.name.startswith("VIS")]:
        obj.data.color_attributes.remove(obj.data.color_attributes[name])


def main():
    args = parse_args()
    sheet = Path(args.sheet)
    out = Path(args.output) if args.output else (
        Path(__file__).resolve().parents[2] / "assets" / "models" / f"{sheet.stem}_fullbody.glb")
    rgb = np.asarray(Image.open(sheet).convert("RGB")).astype(np.float64)
    views = find_views(rgb, args.height)
    for name, v in zip(VIEW_NAMES, views):
        print(f"{name:14s} cols {v.left}-{v.right}  rows {v.top}-{v.bottom}  {v.mpp * 1000:.2f} mm/px")

    grid = Grid(args.voxel, args.height)
    occ = reconstruct_volume(views, grid, not args.no_depth, rgb)
    verts, faces = volume_to_mesh(occ, grid)
    print(f"Marching cubes: {len(verts)} vertices, {len(faces)} faces")

    # The sheet only shows one side: texture the other from mirrored side/3-4 views.
    tex_views = list(views)
    for v in (views[1], views[2]):
        m = copy.copy(v)
        m.angle, m.mirror, m.weight = -v.angle, True, 0.6
        tex_views.append(m)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    obj = make_object(verts, faces, args.faces)
    visibility(obj, tex_views)
    with tempfile.TemporaryDirectory() as tmp:
        # Bleed subject colours into the backdrop so edge texels never pick up background.
        any_mask = np.zeros(views[0].mask.shape, bool)
        for v in views:
            any_mask |= v.mask
        # Silhouette edge pixels mix in the backdrop: take colours from slightly inside.
        any_mask = ndimage.binary_erosion(any_mask, iterations=3)
        _, (ri, ci) = ndimage.distance_transform_edt(~any_mask, return_indices=True)
        bled = Path(tmp) / "sheet_bled.png"
        Image.fromarray(rgb[ri, ci].astype(np.uint8)).save(bled)
        sheet_img = bpy.data.images.load(str(bled))
        bake_texture(obj, sheet_img, tex_views, args.texture, Path(tmp) / "body.jpg")
        out.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_yup=True,
                                  export_image_format="AUTO")
    tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    print(f"Exported {out} ({out.stat().st_size / 1e6:.1f} MB, ~{tris} triangles)")


if __name__ == "__main__":
    main()
