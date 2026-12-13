"""Procedurally generate a low-poly stylised tree and export it as a GLB file.

Usage (headless, no GUI required):
    python tools/blender/generate_tree.py [output.glb] [--seed N]

or with a Blender install:
    blender -b -P tools/blender/generate_tree.py -- [output.glb] [--seed N]

The tree is made of two meshes so it stays easy to recolour in any engine:
  * "Trunk"   - recursive tapered branches (bark material)
  * "Foliage" - jittered icosphere leaf clusters at the branch tips (leaf material)
The model stands on the origin, is Y-up once exported (glTF convention) and is
roughly 5 m tall (default seed: ~5.3 m high, ~4 m crown).
"""

import argparse
import math
import random
import sys
from pathlib import Path

import bpy  # must come first: the pip `bpy` wheel registers bmesh/mathutils on import
import bmesh
from mathutils import Matrix, Vector

DEFAULT_OUTPUT = Path(__file__).resolve().parents[2] / "assets" / "models" / "tree.glb"


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("output", nargs="?", default=str(DEFAULT_OUTPUT))
    parser.add_argument("--seed", type=int, default=7)
    return parser.parse_args(argv)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name, color, roughness):
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:  # Blender < 5.0 creates materials without nodes
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    mat.diffuse_color = (*color, 1.0)
    return mat


def orient(direction):
    """Rotation matrix mapping +Z onto ``direction``."""
    return direction.to_track_quat("Z", "Y").to_matrix().to_4x4()


class TreeBuilder:
    def __init__(self, rng):
        self.rng = rng
        self.bark = bmesh.new()
        self.leaves = bmesh.new()

    def branch(self, start, direction, length, radius, depth):
        direction = direction.normalized()
        end = start + direction * length
        tip_radius = radius * 0.65
        # Cone is centred on its origin, so place it at the segment midpoint.
        matrix = Matrix.Translation((start + end) / 2) @ orient(direction)
        bmesh.ops.create_cone(
            self.bark, cap_ends=True, segments=max(5, 4 + depth * 2),
            radius1=radius, radius2=tip_radius, depth=length, matrix=matrix,
        )

        if depth == 0:
            self.leaf_cluster(end, size=self.rng.uniform(0.55, 0.8))
            return

        children = 2 if depth > 2 else self.rng.choice((2, 3))
        base_angle = self.rng.uniform(0, math.tau)
        for i in range(children):
            spread = math.radians(self.rng.uniform(25, 42))
            twist = base_angle + i * math.tau / children + self.rng.uniform(-0.3, 0.3)
            # Tilt away from the parent axis, then spin around it.
            perpendicular = direction.orthogonal().normalized()
            tilt = Matrix.Rotation(spread, 3, perpendicular)
            spin = Matrix.Rotation(twist, 3, direction)
            child_dir = spin @ tilt @ direction
            child_dir.z += 0.25  # gentle phototropism: branches reach upward
            self.branch(end, child_dir, length * self.rng.uniform(0.68, 0.8),
                        tip_radius, depth - 1)

        # Extra foliage on mid-level branches fills the crown.
        if depth <= 2:
            self.leaf_cluster(end, size=self.rng.uniform(0.45, 0.65))

    def leaf_cluster(self, centre, size):
        result = bmesh.ops.create_icosphere(
            self.leaves, subdivisions=1, radius=size,
            matrix=Matrix.Translation(centre),
        )
        for v in result["verts"]:
            offset = v.co - centre
            v.co = centre + offset * self.rng.uniform(0.8, 1.15)

    def to_object(self, bm, name, material):
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        for poly in mesh.polygons:
            poly.use_smooth = False  # faceted low-poly look
        mesh.materials.append(material)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def build_tree(seed):
    rng = random.Random(seed)
    builder = TreeBuilder(rng)
    builder.branch(Vector((0, 0, 0)), Vector((0, 0, 1)), length=1.6, radius=0.18, depth=4)

    bark = make_material("Bark", (0.30, 0.18, 0.09), roughness=0.9)
    leaf = make_material("Leaves", (0.16, 0.45, 0.14), roughness=0.7)
    trunk = builder.to_object(builder.bark, "Trunk", bark)
    foliage = builder.to_object(builder.leaves, "Foliage", leaf)

    root = bpy.data.objects.new("Tree", None)
    bpy.context.scene.collection.objects.link(root)
    trunk.parent = root
    foliage.parent = root
    return root, trunk, foliage


def export_glb(path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_yup=True)
    return path


def main():
    args = parse_args()
    reset_scene()
    _, trunk, foliage = build_tree(args.seed)
    out = export_glb(args.output)
    tris = sum(len(p.vertices) - 2 for o in (trunk, foliage) for p in o.data.polygons)
    print(f"Exported {out} ({out.stat().st_size} bytes, ~{tris} triangles)")


if __name__ == "__main__":
    main()
