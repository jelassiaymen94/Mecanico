"""Render preview images of a GLB model in a simple outdoor scene (sun + sky + ground).

Usage:
    python tools/blender/render_preview.py model.glb output_dir [--samples 64] [--size 800]

Writes ``full.png`` (whole model from eye level), ``crown.png`` (close-up of
the upper part) and ``base.png`` (close-up of the bottom) into ``output_dir``.
Useful to check a generated asset without opening the Blender GUI.
"""

import argparse
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("model")
    parser.add_argument("output_dir")
    parser.add_argument("--samples", type=int, default=64)
    parser.add_argument("--size", type=int, default=800)
    parser.add_argument("--views", default="full,crown,base")
    return parser.parse_args(argv)


def setup_scene(model, samples, size):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=model)
    scene = bpy.context.scene
    meshes = [o for o in scene.objects if o.type == "MESH"]
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])

    # Ground.
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0))
    ground = bpy.context.active_object
    gmat = bpy.data.materials.new("Ground")
    if gmat.node_tree is None:
        gmat.use_nodes = True
    bsdf = gmat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.13, 0.17, 0.07, 1)
    bsdf.inputs["Roughness"].default_value = 1.0
    ground.data.materials.append(gmat)

    # Sun + sky.
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 4.5
    sun.data.angle = math.radians(1.5)
    sun.data.color = (1.0, 0.96, 0.9)
    sun.rotation_euler = (math.radians(42), 0, math.radians(-35))
    scene.collection.objects.link(sun)
    world = bpy.data.worlds.new("Sky")
    scene.world = world
    if world.node_tree is None:
        world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.55, 0.70, 0.95, 1)
    bg.inputs["Strength"].default_value = 0.9

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    try:
        scene.cycles.use_denoising = True
    except Exception:
        pass
    scene.render.resolution_x = size
    scene.render.resolution_y = int(size * 1.0)
    scene.view_settings.view_transform = "AgX" if "AgX" in [
        i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    return scene, lo, hi


def camera(scene, location, target, lens):
    cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    cam.data.lens = lens
    cam.location = location
    cam.rotation_euler = (target - location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


def main():
    args = parse_args()
    out = Path(args.output_dir)
    out.mkdir(parents=True, exist_ok=True)
    scene, lo, hi = setup_scene(args.model, args.samples, args.size)
    centre = (lo + hi) / 2
    height = hi.z - max(lo.z, 0)
    width = max(hi.x - lo.x, hi.y - lo.y)
    extent = max(height, width)
    direction = Vector((0.75, -1.0, 0)).normalized()
    views = {
        "full": (centre + direction * extent * 1.9 + Vector((0, 0, 1.6 - centre.z)),
                 Vector((centre.x, centre.y, height * 0.47)), 35),
        "crown": (centre + direction * extent * 0.55 + Vector((0, 0, height * 0.75 - centre.z)),
                  Vector((centre.x, centre.y, height * 0.8)), 35),
        "base": (Vector((centre.x, centre.y, 0)) + direction * 3.2 + Vector((0, 0, 1.0)),
                 Vector((centre.x, centre.y, 0.7)), 35),
    }
    for name in args.views.split(","):
        if name.startswith("az"):  # orbit view at mid height: az0 = front (-Y), az90 = right side
            az = math.radians(float(name[2:]))
            target = Vector((centre.x, centre.y, centre.z))
            loc = target + Vector((math.sin(az), -math.cos(az), 0.08)) * extent * 2.6
            views[name] = (loc, target, 50)
        loc, target, lens = views[name]
        camera(scene, loc, target, lens)
        scene.render.filepath = str((out / f"{name}.png").resolve())
        bpy.ops.render.render(write_still=True)
        print(f"Rendered {scene.render.filepath}")


if __name__ == "__main__":
    main()
