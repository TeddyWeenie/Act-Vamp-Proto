# Tripo bakes a second face onto the back of these chibi models. Paint the concept back view over the
# back-facing surfaces instead: project it from behind in the rest pose (forward -X, right +Y, feet z=0),
# weighted by how far the rest normal points backward. Stored per vertex (UV "backuv" + attribute "backw"),
# so it follows any pose; survives bmesh head removal. Used by render_foe.py-style hero scripts via VOLF_BACKPROJ.
import bpy, math
from mathutils import Matrix

def prepare(arm, meshes, img_path, flip=False):
    """call before any pose/action is applied or mesh is cut; returns state for inject()"""
    old = arm.data.pose_position if arm else None
    if arm: arm.data.pose_position = "REST"
    bpy.context.view_layer.update()
    Rc = Matrix.Rotation(math.pi, 3, "Z") if flip else Matrix.Identity(3)
    dg = bpy.context.evaluated_depsgraph_get(); rest = {}
    for o in meshes:
        ev = o.evaluated_get(dg); me = ev.to_mesh(); m3 = o.matrix_world.to_3x3()
        rest[o.name] = [(Rc @ (o.matrix_world @ v.co), (Rc @ (m3 @ v.normal)).normalized()) for v in me.vertices]
        ev.to_mesh_clear()
    if arm: arm.data.pose_position = old
    bpy.context.view_layer.update()
    allp = [p for L in rest.values() for p, n in L]
    z0, z1 = min(p.z for p in allp), max(p.z for p in allp)
    ys = [p.y for p in allp]; yc = (min(ys) + max(ys)) / 2
    img = bpy.data.images.load(img_path)
    w, h = img.size; ww = (z1 - z0) * w / h          # uniform scale: concept figure height = model height
    for o in meshes:
        me = o.data; L = rest[o.name]
        if len(L) != len(me.vertices): print("BACKPROJ skip", o.name); continue
        uv = me.uv_layers.new(name="backuv")
        for lp in me.loops:
            p = L[lp.vertex_index][0]; uv.data[lp.index].uv = (0.5 + (p.y - yc) / ww, (p.z - z0) / (z1 - z0))
        at = me.attributes.new("backw", "FLOAT", "POINT")
        fw = me.attributes.get("flatw")   # backflat.py patch (only on models flattened with VOLF_BACKFLAT)
        for i, (p, n) in enumerate(L): at.data[i].value = max(min(1.0, max(0.0, (n.x - 0.1) / 0.35)), fw.data[i].value if fw else 0.0)
    print("BACKPROJ ok", img_path, round(z0, 3), round(z1, 3), round(yc, 3))
    return {"img": img, "mats": {ms.material.name for o in meshes for ms in o.material_slots if ms.material}}

def inject(st, m, N, Lk, color):
    if not st or m.name not in st["mats"]: return color
    uvn = N.new("ShaderNodeUVMap"); uvn.uv_map = "backuv"
    tex = N.new("ShaderNodeTexImage"); tex.image = st["img"]; tex.extension = "CLIP"; Lk.new(uvn.outputs[0], tex.inputs[0])
    atn = N.new("ShaderNodeAttribute"); atn.attribute_name = "backw"
    fac = N.new("ShaderNodeMath"); fac.operation = "MULTIPLY"; Lk.new(atn.outputs["Fac"], fac.inputs[0]); Lk.new(tex.outputs["Alpha"], fac.inputs[1])
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; Lk.new(fac.outputs[0], mx.inputs[0]); Lk.new(color, mx.inputs[6]); Lk.new(tex.outputs["Color"], mx.inputs[7])
    return mx.outputs[2]
