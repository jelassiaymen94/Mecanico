"""Turn a single frontal portrait photo (plain background) into a textured 3D bust (GLB).

Usage (headless):
    python tools/blender/photo_to_bust.py photo.jpg [output.glb] [--height 0.55]

Requires, in the same Python as ``bpy``:  torch (CPU is fine), transformers, pillow, scipy.

Pipeline
--------
1. Segmentation: the subject is separated from the plain background by colour
   distance to the border colour, then cleaned (largest component, holes filled).
2. Depth: Depth Anything V2 (monocular depth network) predicts relative depth for
   every pixel; it is smoothed, normalised inside the mask and mapped to metres.
3. Geometry: a closed, watertight bust is built from two height fields over the
   mask - the *front* from the predicted depth, the *back* by "inflating" the
   silhouette (rounded profile from the distance-to-edge) - stitched together by
   side walls along the silhouette. The flat bottom closes where the photo is cut.
4. Textures: the photo (with colour bled outwards so silhouette edges carry no
   background halo) is projected on the front. The unseen back gets a synthesized
   texture: hair tiled from the top of the head above the neck line, garment
   tiled from the torso below it.

Only one view is available, so the front is faithful and the back is plausible
but invented. The output faces -Y in Blender (= +Z "front" in glTF).
"""

import argparse
import sys
import tempfile
from pathlib import Path

import bpy  # must come first: the pip `bpy` wheel registers bmesh/mathutils on import
import numpy as np
from PIL import Image
from scipy import ndimage

DEPTH_MODEL = "depth-anything/Depth-Anything-V2-Small-hf"


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("photo")
    parser.add_argument("output", nargs="?")
    parser.add_argument("--height", type=float, default=0.55, help="real height of the bust in metres")
    parser.add_argument("--relief", type=float, default=0.26, help="front depth range in metres")
    parser.add_argument("--grid", type=int, default=4, help="mesh grid step in source pixels")
    parser.add_argument("--texture-width", type=int, default=1024)
    return parser.parse_args(argv)


# ---------------------------------------------------------------- segmentation
def segment(rgb):
    """Boolean mask of the subject on a plain, roughly uniform background."""
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[0], rgb[:, 0], rgb[:, -1], rgb[: h // 2, 0]])
    bg = np.median(border, axis=0)
    dist = np.linalg.norm(rgb - bg, axis=2)
    mask = dist > 28
    mask = ndimage.binary_opening(mask, iterations=2)
    labels, n = ndimage.label(mask)
    if n == 0:
        raise SystemExit("No subject found: is the background plain?")
    sizes = ndimage.sum(mask, labels, range(1, n + 1))
    mask = labels == (1 + int(np.argmax(sizes)))
    mask = ndimage.binary_fill_holes(mask)
    mask = ndimage.binary_closing(mask, iterations=3)
    return mask


def crop_to(mask, margin=8):
    rows, cols = np.where(mask)
    r0, r1 = max(rows.min() - margin, 0), min(rows.max() + margin + 1, mask.shape[0])
    c0, c1 = max(cols.min() - margin, 0), min(cols.max() + margin + 1, mask.shape[1])
    return slice(r0, r1), slice(c0, c1)


def bleed(rgb, mask):
    """Replace background pixels by the nearest subject pixel (no halos at the edge)."""
    _, (ri, ci) = ndimage.distance_transform_edt(~mask, return_indices=True)
    return rgb[ri, ci]


# ----------------------------------------------------------------------- depth
def estimate_depth(image):
    from transformers import pipeline

    pipe = pipeline("depth-estimation", model=DEPTH_MODEL, device="cpu")
    pred = pipe(image)["predicted_depth"]
    import torch

    pred = torch.nn.functional.interpolate(pred[None] if pred.dim() == 3 else pred[None, None],
                                           size=(image.height, image.width), mode="bicubic",
                                           align_corners=False)
    return pred.squeeze().numpy().astype(np.float64)  # relative inverse depth: larger = closer


# --------------------------------------------------------------------- textures
def back_texture(rgb, mask, edge_px):
    """Invent the unseen back: hair above the neck line, garment below."""
    h, w, _ = rgb.shape
    rows = np.where(mask.any(axis=1))[0]
    top, bottom = rows.min(), rows.max()
    widths = mask.sum(axis=1)
    lo, hi = int(top + 0.35 * (bottom - top)), int(top + 0.65 * (bottom - top))
    neck = lo + int(np.argmin(widths[lo:hi]))

    lum = rgb.mean(axis=2)
    sat = rgb.max(axis=2) - rgb.min(axis=2)

    # Hair band: the top of the head, light/grey low-saturation pixels.
    band = slice(top + int(0.03 * (bottom - top)), top + int(0.14 * (bottom - top)))
    band_h = band.stop - band.start
    # Only columns fully covered by hair in the band (no wisps blended with background).
    full = np.where(mask[band].mean(axis=0) > 0.98)[0]
    full = full[ndimage.binary_erosion(np.isin(np.arange(w), full), iterations=12)[full]]
    hc0, hcw = int(full.min()), int(full.max() - full.min() + 1)
    hair = rgb[band, hc0:hc0 + hcw]
    rr = np.arange(h)
    hair_rows = (rr - band.start) % (2 * band_h)
    hair_rows = np.where(hair_rows >= band_h, 2 * band_h - 1 - hair_rows, hair_rows)  # mirror-tile
    cols = (np.arange(w) - hc0) % (2 * hcw)
    cols = np.where(cols >= hcw, 2 * hcw - 1 - cols, cols)
    hair_tile = hair[hair_rows][:, cols]

    # Garment patch: a textured region of the torso away from the centre line.
    torso_rows = np.where(np.arange(h) > neck + 0.3 * (bottom - neck))[0]
    patch_r = slice(int(torso_rows[0]), int(min(torso_rows[0] + 0.25 * h, bottom - 4)))
    left_cols = np.where(mask[patch_r].all(axis=0))[0]
    centre = w // 2
    side_cols = left_cols[left_cols < centre - 0.1 * w]
    if len(side_cols) < 16:
        side_cols = left_cols
    patch_c = slice(int(side_cols[0]), int(side_cols[0] + max(16, min(len(side_cols), 0.2 * w))))
    patch = rgb[patch_r, patch_c]
    ph, pw, _ = patch.shape
    ty = np.arange(h) % (2 * ph)
    ty = np.where(ty >= ph, 2 * ph - 1 - ty, ty)
    tx = np.arange(w) % (2 * pw)
    tx = np.where(tx >= pw, 2 * pw - 1 - tx, tx)
    garment_tile = patch[ty][:, tx]

    head = (rr[:, None] < neck) & ~((lum < 90) & (sat < 25) & (rr[:, None] > top + 0.75 * (neck - top)))
    weight = ndimage.gaussian_filter(head.astype(float), 6)[..., None]
    back = hair_tile * weight + garment_tile * (1 - weight)

    # Skin seen near the silhouette (ears, jaw, neck) wraps around the sides.
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    skin = mask & (r > g) & (g > b) & (r - b > 22) & (lum > 70)
    skin = ndimage.binary_opening(skin, iterations=2)
    near_edge = ndimage.distance_transform_edt(mask) < edge_px
    keep = ndimage.gaussian_filter((skin & near_edge).astype(float), 3)[..., None]
    back = rgb * keep + back * (1 - keep)
    return back, neck


def to_image(name, rgb, path, width):
    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    img = img.resize((width, int(round(width * rgb.shape[0] / rgb.shape[1]))), Image.LANCZOS)
    img.save(path, quality=92)
    loaded = bpy.data.images.load(str(path))
    loaded.name = name
    return loaded


def glasses_masks(rgb, mask, neck):
    """(frame, region): dark eyewear frame, and frame + the lens area it encloses."""
    lum = rgb.mean(axis=2)
    rows = np.arange(mask.shape[0])[:, None]
    frame = mask & (lum < 55) & (rows < neck)
    frame = ndimage.binary_opening(frame, iterations=1)
    labels, n = ndimage.label(frame)
    if n:
        sizes = ndimage.sum(frame, labels, range(1, n + 1))
        frame = np.isin(labels, 1 + np.where(sizes > 0.02 * sizes.max())[0])
    region = ndimage.binary_fill_holes(ndimage.binary_closing(frame, iterations=4))
    return frame, region


def arc_uv(surface, g_mask, planar_u, planar_v, step_m):
    """Re-distribute planar UVs by arc length so steep areas are not smeared."""
    u = planar_u.copy()
    v = planar_v.copy()
    for axis, src, dst in ((1, planar_u, u), (0, planar_v, v)):
        n_lines = g_mask.shape[1 - axis]
        for i in range(n_lines):
            line = g_mask[i] if axis == 1 else g_mask[:, i]
            idx = np.where(line)[0]
            if len(idx) < 2:
                continue
            for run in np.split(idx, np.where(np.diff(idx) > 1)[0] + 1):
                if len(run) < 2:
                    continue
                d = surface[i, run] if axis == 1 else surface[run, i]
                seg = np.hypot(step_m, np.diff(d))
                cum = np.concatenate(([0.0], np.cumsum(seg)))
                a = src[i, run[0]] if axis == 1 else src[run[0], i]
                b = src[i, run[-1]] if axis == 1 else src[run[-1], i]
                vals = a + (b - a) * cum / cum[-1]
                if axis == 1:
                    dst[i, run] = vals
                else:
                    dst[run, i] = vals
    return u, v


# ------------------------------------------------------------------------- mesh
def build_bust(depth, mask, mpp, relief, step, glasses=None):
    h, w = mask.shape
    g_mask = mask[::step, ::step]
    gh, gw = g_mask.shape
    g_mask = ndimage.binary_opening(g_mask, iterations=1)
    g_depth = ndimage.gaussian_filter(depth, 1.5)[::step, ::step]

    # Distance to the silhouette in metres (drives side rounding and back inflation).
    # The photo's bottom edge is a cut, not a silhouette: pad it so the bust keeps
    # its full thickness there and gets a flat base.
    pad = 64
    padded = np.vstack((g_mask, np.repeat(g_mask[-1:], pad, axis=0)))
    dist = np.maximum(ndimage.distance_transform_edt(padded)[:gh] - 1.0, 0.0) * step * mpp

    vals = g_depth[g_mask]
    lo, hi = np.percentile(vals, 1), np.percentile(vals, 99.5)
    dn = np.clip((g_depth - lo) / (hi - lo), 0, 1)
    edge_round = np.clip(dist / 0.025, 0, 1)
    edge_round = edge_round * edge_round * (3 - 2 * edge_round)
    front = relief * dn ** 1.15 * edge_round + 0.004 * np.clip(dist / 0.004, 0, 1) + 0.0005
    back = -np.minimum(0.42 * np.sqrt(dist), 0.17)

    region = np.zeros_like(g_mask)
    if glasses is not None:
        # Depth networks push eyewear far forward; rebuild the face behind it and
        # sit the frame just in front of the face.
        frame = glasses[0][::step, ::step] & g_mask
        region = ndimage.binary_dilation(glasses[1][::step, ::step], iterations=2) & g_mask
        if region.any():
            _, (ri, ci) = ndimage.distance_transform_edt(region, return_indices=True)
            filled = ndimage.gaussian_filter(np.where(region, front[ri, ci], front), 2.0)
            front = np.where(region, filled, front) + 0.004 * ndimage.gaussian_filter(frame.astype(float), 1.0)

    rr, cc = np.mgrid[0:gh, 0:gw]
    x = (cc * step - w / 2) * mpp
    z = (h - rr * step) * mpp  # up
    idx = -np.ones((gh, gw), dtype=np.int64)
    idx[g_mask] = np.arange(g_mask.sum())
    n = int(g_mask.sum())

    # Blender: front of the bust looks towards -Y.
    front_v = np.column_stack((x[g_mask], -front[g_mask], z[g_mask]))
    back_v = np.column_stack((x[g_mask], -back[g_mask], z[g_mask]))
    verts = np.vstack((front_v, back_v))
    pu = (cc * step + 0.5) / w
    pv = 1 - (rr * step + 0.5) / h
    step_m = step * mpp
    bu, bv = arc_uv(back, g_mask, pu, pv, step_m)
    fu, fv = arc_uv(front, g_mask, pu, pv, step_m)
    uv_photo = np.column_stack((pu[g_mask], pv[g_mask]))
    uv_back = np.column_stack((bu[g_mask], bv[g_mask]))
    uv_front_arc = np.column_stack((fu[g_mask], fv[g_mask]))
    # How directly each front vertex faces the camera (1 = head-on).
    gz, gx = np.gradient(front, step_m)
    facing = (1 / np.sqrt(1 + gx * gx + gz * gz))[g_mask]

    a, b = idx[:-1, :-1], idx[:-1, 1:]
    c, d = idx[1:, 1:], idx[1:, :-1]
    ok = (a >= 0) & (b >= 0) & (c >= 0) & (d >= 0)
    quads = np.column_stack((a[ok], d[ok], c[ok], b[ok]))  # CCW seen from the front

    edges = np.vstack([quads[:, [0, 1]], quads[:, [1, 2]], quads[:, [2, 3]], quads[:, [3, 0]]])
    key = np.sort(edges, axis=1)
    _, inv, counts = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    boundary = edges[counts[inv.ravel()] == 1]
    sides = np.column_stack((boundary[:, 1], boundary[:, 0], boundary[:, 0] + n, boundary[:, 1] + n))

    # Near the silhouette the projected photo would smear: use the synthesized texture.
    steep = (facing[quads].mean(axis=1) < 0.33) & (dist[g_mask][quads].mean(axis=1) < 0.035)
    if glasses is not None:
        on_glasses = region[g_mask][quads].any(axis=1) & (dist[g_mask][quads].mean(axis=1) > 0.02)
        steep &= ~on_glasses  # keep the photo on the eyewear, except where it meets the outline
    faces = np.vstack((quads, quads[:, ::-1] + n, sides))
    loop_uv = np.vstack((
        np.where(steep[:, None, None], uv_front_arc[quads], uv_photo[quads]),
        uv_back[quads[:, ::-1]],
        uv_back[sides % n],
    ))
    material = np.concatenate((steep.astype(int), np.ones(len(quads) + len(sides), int)))
    return verts, faces, loop_uv, material


def make_material(name, image, roughness):
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = roughness
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.extension = "EXTEND"
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    mat.use_backface_culling = True  # watertight mesh: single-sided in glTF
    return mat


def to_object(verts, faces, loop_uv, material, front_mat, back_mat):
    mesh = bpy.data.meshes.new("Bust")
    mesh.from_pydata(verts.tolist(), [], faces.tolist())
    mesh.materials.append(front_mat)
    mesh.materials.append(back_mat)
    mesh.polygons.foreach_set("material_index", material)
    layer = mesh.uv_layers.new(name="UVMap")  # all faces are quads: loops follow face order
    layer.data.foreach_set("uv", loop_uv.astype(np.float32).ravel())
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.validate()
    obj = bpy.data.objects.new("Bust", mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def main():
    args = parse_args()
    photo = Path(args.photo)
    out = Path(args.output) if args.output else Path(__file__).resolve().parents[2] / "assets" / "models" / f"{photo.stem}_bust.glb"

    rgb_full = np.asarray(Image.open(photo).convert("RGB")).astype(np.float64)
    mask_full = segment(rgb_full)
    rs, cs = crop_to(mask_full)
    rgb, mask = rgb_full[rs, cs], mask_full[rs, cs]
    mpp = args.height / mask.any(axis=1).sum()
    print(f"Subject {mask.shape[1]}x{mask.shape[0]} px -> {mpp * 1000:.3f} mm/px")

    depth = estimate_depth(Image.fromarray(rgb.astype(np.uint8)))
    front_rgb = bleed(rgb, mask)
    back_rgb, neck = back_texture(front_rgb, mask, edge_px=0.035 / mpp)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    with tempfile.TemporaryDirectory() as tmp:
        front_img = to_image("photo_front", front_rgb, Path(tmp) / "front.jpg", args.texture_width)
        back_img = to_image("synth_back", back_rgb, Path(tmp) / "back.jpg", args.texture_width)
        glasses = glasses_masks(rgb, mask, neck)
        verts, faces, loop_uv, material = build_bust(depth, mask, mpp, args.relief, args.grid, glasses)
        obj = to_object(verts, faces, loop_uv, material,
                        make_material("Front", front_img, 0.6), make_material("Back", back_img, 0.75))
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.delete_loose()
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode="OBJECT")
        out.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_yup=True,
                                  export_image_format="AUTO")
    tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    print(f"Exported {out} ({out.stat().st_size / 1e6:.1f} MB, ~{tris} triangles)")


if __name__ == "__main__":
    main()
