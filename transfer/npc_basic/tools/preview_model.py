# Quick look at a Tripo model: front/right/back/left renders (<out>_0..3.png), stitched afterwards with PIL.
# usage: blender -b --python preview_model.py -- <glb> <out_prefix>
import bpy, sys, math, os
from mathutils import Vector
glb, out = sys.argv[sys.argv.index("--") + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glb)
sc = bpy.context.scene
sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE_NEXT"
sc.render.resolution_x = sc.render.resolution_y = 400; sc.render.film_transparent = True; sc.view_settings.view_transform = "Standard"
root = bpy.data.objects.new("root", None); bpy.context.collection.objects.link(root)
for o in list(bpy.data.objects):
    if o.parent is None and o != root: o.parent = root
bpy.context.view_layer.update()
pts = [o.matrix_world @ v.co for o in bpy.data.objects if o.type == "MESH" for v in o.data.vertices]
lo = min(p.z for p in pts); hi = max(p.z for p in pts)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = "ORTHO"; cam.data.ortho_scale = (hi - lo) * 1.1
cam.location = (0, -5, (hi + lo) / 2); cam.rotation_euler = (math.radians(90), 0, 0)
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 3; sc.collection.objects.link(sun); sun.rotation_euler = (0.7, 0.2, 0.4)
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
for i, yaw in enumerate([0, 90, 180, 270]):
    root.rotation_euler = (0, 0, math.radians(yaw)); bpy.context.view_layer.update()
    sc.render.filepath = os.path.abspath(f"{out}_{i}.png"); bpy.ops.render.render(write_still=True)
print("PREVIEW_OK")
