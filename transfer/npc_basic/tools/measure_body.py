# Prints body height (world units, rest pose) = Head bone head z - mean foot bone head z.
# usage: blender -b --python measure_body.py -- <rigged.glb>
import bpy, sys
glb = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
bpy.context.view_layer.update()
pb = arm.pose.bones
z = lambda b: (arm.matrix_world @ pb[b].head).z
feet = (z("L_Foot") + z("R_Foot")) / 2
print("BODY %.6f" % (z("Head") - feet))
