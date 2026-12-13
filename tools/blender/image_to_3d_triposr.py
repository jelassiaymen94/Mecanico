"""Single-image to 3D with TripoSR (feed-forward reconstruction network), exported as GLB.

Usage (headless, CPU is fine):
    python tools/blender/image_to_3d_triposr.py photo.jpg [output.glb]
        [--triposr-dir ~/.local/opt/TripoSR] [--mc-resolution 256] [--foreground-ratio 0.85]

Setup (same Python as ``bpy``):
    git clone https://github.com/VAST-AI-Research/TripoSR ~/.local/opt/TripoSR
    pip install torch --index-url https://download.pytorch.org/whl/cpu
    pip install "numpy<2" omegaconf einops trimesh scikit-build-core pybind11 cmake ninja
    pip install --no-build-isolation git+https://github.com/tatsy/torchmcubes.git
    pip install --no-deps --target ~/.local/opt/triposr-site "transformers==4.44.2" "tokenizers<0.20,>=0.19" "huggingface-hub<1.0"

Unlike ``photo_to_bust.py`` (depth relief + invented back), TripoSR predicts a
full 360-degree shape and colour from the single view, learned from 3D data.
The background is removed with the same plain-background segmentation as the
bust pipeline, so ``rembg`` is not required.
"""

import argparse
import sys
import types
from pathlib import Path

import bpy  # must come first: the pip `bpy` wheel registers bmesh/mathutils on import
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from photo_to_bust import crop_to, segment  # noqa: E402

MODEL_REPO = "stabilityai/TripoSR"


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("photo")
    parser.add_argument("output", nargs="?")
    parser.add_argument("--triposr-dir", default=str(Path.home() / ".local" / "opt" / "TripoSR"))
    parser.add_argument("--site-dir", default=str(Path.home() / ".local" / "opt" / "triposr-site"),
                        help="optional extra site-packages (e.g. transformers 4.x) put first on sys.path")
    parser.add_argument("--mc-resolution", type=int, default=256)
    parser.add_argument("--foreground-ratio", type=float, default=0.85)
    parser.add_argument("--height", type=float, default=0.55, help="rescale the result to this height (m)")
    return parser.parse_args(argv)


def import_tsr(triposr_dir, site_dir):
    # tsr.utils imports rembg at module level; we never call it, so a stub suffices
    # (avoids rembg's heavy deps, e.g. it needs Python built with lzma).
    sys.modules.setdefault("rembg", types.ModuleType("rembg"))
    sys.path.insert(0, triposr_dir)
    # TripoSR's checkpoint uses the transformers 4.x ViT parameter names; newer
    # releases renamed them, so an isolated 4.x install can be put first.
    if site_dir and Path(site_dir).is_dir():
        sys.path.insert(0, site_dir)
    from tsr.system import TSR
    from tsr.utils import resize_foreground

    return TSR, resize_foreground


def prepare_image(photo, resize_foreground, ratio):
    rgb = np.asarray(Image.open(photo).convert("RGB"))
    mask = segment(rgb.astype(np.float64))
    rs, cs = crop_to(mask)
    rgba = np.dstack((rgb, (mask * 255).astype(np.uint8)))[rs, cs]
    image = resize_foreground(Image.fromarray(rgba, "RGBA"), ratio)
    arr = np.asarray(image).astype(np.float32) / 255.0
    arr = arr[:, :, :3] * arr[:, :, 3:4] + (1 - arr[:, :, 3:4]) * 0.5  # grey background, as trained
    return Image.fromarray((arr * 255.0).astype(np.uint8))


def build_object(mesh, height):
    verts = np.asarray(mesh.vertices, dtype=np.float64)
    faces = np.asarray(mesh.faces, dtype=np.int64)
    colors = np.asarray(mesh.visual.vertex_colors, dtype=np.float32)[:, :4] / 255.0

    # TripoSR: +Z up, the input view looks along +X. Blender front view looks along +Y,
    # so rotate -90 degrees about Z to make the subject face -Y.
    verts = np.column_stack((verts[:, 1], -verts[:, 0], verts[:, 2]))
    verts[:, 2] -= verts[:, 2].min()
    verts[:, :2] -= (verts[:, :2].min(axis=0) + verts[:, :2].max(axis=0)) / 2
    verts *= height / verts[:, 2].max()

    me = bpy.data.meshes.new("TripoSR")
    me.from_pydata(verts.tolist(), [], faces.tolist())
    attr = me.color_attributes.new("Col", "BYTE_COLOR", "POINT")
    srgb = np.where(colors[:, :3] <= 0.04045, colors[:, :3] / 12.92, ((colors[:, :3] + 0.055) / 1.055) ** 2.4)
    attr.data.foreach_set("color", np.column_stack((srgb, np.ones(len(srgb)))).astype(np.float32).ravel())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.validate()

    mat = bpy.data.materials.new("VertexColour")
    if mat.node_tree is None:
        mat.use_nodes = True
    nodes = mat.node_tree.nodes
    vc = nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.7
    mat.node_tree.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    me.materials.append(mat)
    obj = bpy.data.objects.new("TripoSR", me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def main():
    args = parse_args()
    photo = Path(args.photo)
    out = Path(args.output) if args.output else (
        Path(__file__).resolve().parents[2] / "assets" / "models" / f"{photo.stem}_triposr.glb")

    import torch

    TSR, resize_foreground = import_tsr(args.triposr_dir, args.site_dir)
    model = TSR.from_pretrained(MODEL_REPO, config_name="config.yaml", weight_name="model.ckpt")
    model.renderer.set_chunk_size(8192)
    model.to("cpu")

    image = prepare_image(photo, resize_foreground, args.foreground_ratio)
    with torch.no_grad():
        scene_codes = model([image], device="cpu")
        mesh = model.extract_mesh(scene_codes, True, resolution=args.mc_resolution)[0]
    print(f"TripoSR mesh: {len(mesh.vertices)} vertices, {len(mesh.faces)} faces")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_object(mesh, args.height)
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_yup=True,
                              export_vertex_color="MATERIAL")
    print(f"Exported {out} ({out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
