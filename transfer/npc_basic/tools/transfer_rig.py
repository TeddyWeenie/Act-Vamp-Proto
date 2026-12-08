# Rig a model whose Tripo auto-rig failed by borrowing another NPC's Tripo rig (no credits):
#   blender -b --python transfer_rig.py -- <donor_rigged.glb> <target_model.glb> <out_rigged.glb>
# Used for Nina: Tripo's auto-rig failed twice on her model (no reason given). The donor (Marta) skeleton is mapped
# onto the target: height in two pieces (foot->neck, neck->top; neck = narrowest slice under the head), width/depth
# by the body's extents below the neck; each arm chain then gets a similarity transform about the shoulder that lays
# the donor's shoulder->fingertip line onto the target's. Weights: Blender automatic weights (bone heat) on a welded
# copy (UV-seam duplicates merged; bone heat gives all-zero weights on the unwelded Tripo mesh), main bones only,
# copied to the full mesh. Same bone names as every Tripo rig, so the donor's idle clip drives it.
import bpy, sys, bmesh
from mathutils import Vector
from mathutils.kdtree import KDTree
a = sys.argv[sys.argv.index("--") + 1:]; DON, TGT, OUT = a
bpy.ops.wm.read_factory_settings(use_empty=True)
def load(f):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.type == "MESH" and len(o.data.vertices) < 100: bpy.data.objects.remove(o)   # Tripo's icosphere marker
    return [o for o in bpy.data.objects if o not in before]
don = load(DON); arm = next(o for o in don if o.type == "ARMATURE"); dmesh = next(o for o in don if o.type == "MESH")
tgt = load(TGT); tmesh = next(o for o in tgt if o.type == "MESH")
for o in tgt:   # an unrigged Tripo model is centred on the origin: stand it on z=0 like the rigged ones
    if o.parent is None: o.location.z -= min((o.matrix_world @ v.co).z for v in tmesh.data.vertices)
bpy.context.view_layer.update()
def world_verts(o):
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh()
    v = [o.matrix_world @ x.co for x in me.vertices]; e.to_mesh_clear(); return v
DV, TV = world_verts(dmesh), world_verts(tmesh)
def neck_z(V):
    zs = sorted(v.z for v in V); z0, z1 = zs[0], zs[-1]; H = z1 - z0; best = None
    for i in range(40):
        z = z0 + H * (0.50 + 0.25 * i / 40)
        s = [v for v in V if abs(v.z - z) < H * 0.005 and abs(v.y) < H * 0.15 and abs(v.x) < H * 0.15]
        if len(s) < 20: continue
        w = max(v.y for v in s) - min(v.y for v in s)
        if best is None or w < best[0]: best = (w, z)
    return z0, best[1], z1
def ext(V, zn):
    b = [v for v in V if v.z < zn]
    return (max(abs(v.y) for v in b), max(v.x for v in b) - min(v.x for v in b), (max(v.x for v in b) + min(v.x for v in b)) / 2)
dz0, dn, dz1 = neck_z(DV); tz0, tn, tz1 = neck_z(TV)
dy, dx, dcx = ext(DV, dn); ty, tx, tcx = ext(TV, tn)
print("DONOR z", round(dz0, 3), round(dn, 3), round(dz1, 3), "y", round(dy, 3), "x", round(dx, 3))
print("TARGET z", round(tz0, 3), round(tn, 3), round(tz1, 3), "y", round(ty, 3), "x", round(tx, 3))
def M(p):
    z = tz0 + (p.z - dz0) * (tn - tz0) / (dn - dz0) if p.z < dn else tn + (p.z - dn) * (tz1 - tn) / (dz1 - dn)
    return Vector((tcx + (p.x - dcx) * tx / dx, p.y * ty / dy, z))
# skeleton: map bone heads/tails in world space (armature edit mode)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode="EDIT")
mw = arm.matrix_world; mi = mw.inverted()
for eb in arm.data.edit_bones:
    h, t = M(mw @ eb.head), M(mw @ eb.tail); eb.head, eb.tail = mi @ h, mi @ t
# arms: the general map puts them roughly; then each arm chain gets a similarity transform about the shoulder
# that lays the donor's shoulder->fingertip line onto the target's (fingertip = farthest arm vertex from the body)
def tip(V, sgn, zn, ymin):
    c = [v for v in V if v.y * sgn > ymin and v.z < zn and v.z > zn * 0.35]
    return max(c, key=lambda v: v.y * sgn)
from mathutils import Matrix
for side, sgn in (("L", -1), ("R", 1)):
    up = arm.data.edit_bones[f"{side}_Upperarm"]; S = mw @ up.head
    dt = M(tip(DV, sgn, dn, 0.13)); tt = tip(TV, sgn, tn, 0.13)
    v0, v1 = dt - S, tt - S
    R = v0.rotation_difference(v1).to_matrix(); k = v1.length / v0.length
    print("ARM", side, "tip donor->target", tuple(round(x, 3) for x in dt), tuple(round(x, 3) for x in tt), "k", round(k, 3))
    for eb in [up] + list(up.children_recursive):
        for attr in ("head", "tail"):
            p = mw @ getattr(eb, attr); setattr(eb, attr, mi @ (S + (R @ (p - S)) * k))
bpy.ops.object.mode_set(mode="OBJECT")
# weights: Blender bone heat (automatic weights) on a welded copy (UV-seam duplicates merged), copied to the full mesh
KEEP = {"Hip", "Waist", "Spine01", "Spine02", "NeckTwist01", "Head"} | {f"{s_}_{b}" for s_ in "LR" for b in ("Clavicle", "Upperarm", "Forearm", "Hand", "Thigh", "Calf", "Foot", "ToeBase")}
import bmesh
proxy = tmesh.copy(); proxy.data = tmesh.data.copy(); bpy.context.collection.objects.link(proxy)
bm = bmesh.new(); bm.from_mesh(proxy.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002); bm.to_mesh(proxy.data); bm.free()
for b in arm.data.bones: b.use_deform = b.name in KEEP
bpy.ops.object.select_all(action="DESELECT"); proxy.select_set(True); arm.select_set(True)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.parent_set(type="ARMATURE_AUTO")
for b in arm.data.bones: b.use_deform = True
print("WEIGHTED proxy", sum(1 for v in proxy.data.vertices if any(g.weight > 0 for g in v.groups)), "/", len(proxy.data.vertices))
tmesh.vertex_groups.clear()
for g in proxy.vertex_groups: tmesh.vertex_groups.new(name=g.name)
dt_ = tmesh.modifiers.new("wt", "DATA_TRANSFER"); dt_.object = proxy; dt_.use_vert_data = True
dt_.data_types_verts = {"VGROUP_WEIGHTS"}; dt_.vert_mapping = "NEAREST"
dt_.layers_vgroup_select_src = "ALL"; dt_.layers_vgroup_select_dst = "NAME"
bpy.context.view_layer.objects.active = tmesh; bpy.ops.object.modifier_apply(modifier="wt")
proxy.parent = None; bpy.data.objects.remove(proxy)
bpy.data.objects.remove(dmesh)
bpy.ops.object.select_all(action="DESELECT"); tmesh.select_set(True); arm.select_set(True)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.parent_set(type="ARMATURE")   # keeps the groups
#print("OBJS", [(o.name, o.type, o.parent.name if o.parent else None, o.parent_type, [(m.type, getattr(m, "object", None) and m.object.name, m.show_viewport) for m in getattr(o, "modifiers", [])], len(o.vertex_groups) if o.type == "MESH" else 0) for o in bpy.data.objects])
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_animations=False)
print("RIG_OK", OUT, len(TV))
