# Standing coat collar for heroes whose drawn back-view heads carry no collar (concept back view: plain crimson
# standing collar with a thin gold top edge). Tripo's body has no collar there, so add one as a separate mesh:
# an elliptical band around the neck in the rest pose (forward -X, right +Y, feet z=0), open at the front
# (the drawn front heads already show the collar/jabot there), rigidly parented to one spine bone so it follows
# every pose, direction and frame alike. Call after the head cut and before the cel materials are built.
# env: VOLF_COLLAR="cx,rx,ry,z0,z1[,gap_deg,flare]"  (centre x, half depth, half width, bottom/top z, front gap)
import bpy, bmesh, math
from mathutils import Vector

def _mat(name, rgb):
    m = bpy.data.materials.new(name); m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*rgb, 1)
    m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.8
    return m

def add(arm, bone, cx, rx, ry, z0, z1, gap_deg=70.0, flare=1.08, rim=0.014, seg=48,
        red=(0.30, 0.035, 0.04), gold=(0.80, 0.50, 0.10), cap=0.0, inner=(0.12, 0.015, 0.02)):
    me = bpy.data.meshes.new("collar"); ob = bpy.data.objects.new("collar", me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(_mat("collar_red", red)); me.materials.append(_mat("collar_gold", gold))
    bm = bmesh.new()
    half = math.radians(gap_deg) / 2
    # angle 0 = front (-X); the band runs from +half to 2pi-half (back half and sides)
    angs = [half + (2 * math.pi - 2 * half) * i / seg for i in range(seg + 1)]
    zs = [z0, z1 - rim, z1]
    rows = []
    for k, z in enumerate(zs):
        f = flare if k == 0 else 1.0        # slightly wider at the bottom so it sits on the shoulders
        rows.append([bm.verts.new((cx - rx * f * math.cos(a), ry * f * math.sin(a), z)) for a in angs])
    for k in range(2):
        for i in range(seg):
            fc = bm.faces.new((rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]))
            fc.material_index = k            # lower band red, top strip gold
    if cap:   # dark plug inside the band so the cut neck stump never shows through once the drawn head has no neck
        me.materials.append(_mat("collar_inner", inner))
        zc = z1 - cap
        ring = [bm.verts.new((cx - rx * 0.98 * math.cos(2 * math.pi * i / seg), ry * 0.98 * math.sin(2 * math.pi * i / seg), zc)) for i in range(seg)]
        fc = bm.faces.new(ring); fc.material_index = 2
    bm.normal_update()
    for fc in bm.faces:                      # normals point outward (away from the neck axis)
        c = fc.calc_center_median()
        if fc.normal.dot(Vector((c.x - cx, c.y, 0))) < 0: fc.normal_flip()
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    b = arm.data.bones[bone]
    ob.parent = arm; ob.parent_type = "BONE"; ob.parent_bone = bone
    # keep the rest-pose world placement: undo the bone's rest matrix (bone parenting sits at the bone tail)
    ob.matrix_parent_inverse = (arm.matrix_world @ b.matrix_local @ _tail_offset(b)).inverted()
    print("COLLAR ok", bone, round(cx, 3), round(rx, 3), round(ry, 3), round(z0, 3), round(z1, 3))
    return ob

def _tail_offset(b):
    from mathutils import Matrix
    return Matrix.Translation((0, b.length, 0))
