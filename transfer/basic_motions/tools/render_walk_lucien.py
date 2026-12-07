# Lucien map walk: the Tripo preset walk (preset:biped:walk retargeted onto the v2 rig, anim/lucien_walk.glb,
# bones only) played on the v2 body, in place (Hip horizontal travel removed, vertical bob kept), rapier sheathed
# in the scabbard on the LEFT hip, both hands empty. Same camera, resolution, cel look, back-projection fix and
# body scale as render_attack.py (copied unchanged below); heads are pasted afterwards with paste_attack.py.
# usage: blender -b --python render_walk.py -- <rigged.glb> <walk.glb> <outdir> <cel|check> <cycle_start> <cycle_end> <n>
#   cycle_start/end are action frames (scene fps of the glTF import) of one full gait cycle; n frames are sampled
#   evenly over it (sub-frame), e.g. 0 28 8.
# env: VOLF_ORTHO (2.1), VOLF_RESK (2), VOLF_NOHEAD=1, VOLF_BODY_SCALE, VOLF_BACKPROJ, VOLF_LOGONLY=1
import bpy, sys, os, math
from mathutils import Vector, Matrix, Quaternion
from bpy_extras.object_utils import world_to_camera_view

args = sys.argv[sys.argv.index("--") + 1:]
GLB, WALK, OUT, MODE = args[0], args[1], os.path.abspath(args[2]), args[3]
C0, C1, NF = float(args[4]), float(args[5]), int(args[6])
KEYSET = os.environ.get("VOLF_KEYSET", "walk")   # output name; VOLF_KEYNAME = key label, VOLF_LOOPFIX=1 bends the cycle end onto its start
os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
ORTHO = float(os.environ.get("VOLF_ORTHO", "2.1"))
RESK = float(os.environ.get("VOLF_RESK", "2"))
RES = round(round(256 / 1.2 * ORTHO) * RESK)
DIRS = eval(os.environ["VOLF_DIRS"]) if "VOLF_DIRS" in os.environ else {"FL": 45, "FR": 135, "BL": -45, "BR": -135}
LOGONLY = os.environ.get("VOLF_LOGONLY") == "1"
NOHEAD = os.environ.get("VOLF_NOHEAD", "0") == "1"
WEAPON, WEAPON_LEN = "rapier", float(os.environ.get("VOLF_WEAPON_LEN", "0.55"))
MS = round(1000 / float(os.environ.get("VOLF_FPS", "12")))

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
for o in list(bpy.data.objects):
    if o.type == "MESH" and o.parent is None: bpy.data.objects.remove(o)   # stray importer icosphere
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
body = next(o for o in bpy.data.objects if o.type == "MESH")
# ---- VOLF_BACKPROJ=<concept back cut-out>: repaint the second face Tripo baked on the back (art/foes_tools/backproj.py)
# ---- VOLF_BACKFLAT="ymax,z0,z1[;...]": flatten the fake front Tripo modelled on the upper back (art/foes_tools/backflat.py)
if os.environ.get("VOLF_BACKFLAT"):
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "foes_tools")); import backflat
    backflat.flatten(body, [[float(v) for v in b.split(",")] for b in os.environ["VOLF_BACKFLAT"].split(";")])
BP = None
if os.environ.get("VOLF_BACKPROJ"):
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "foes_tools")); import backproj
    BP = backproj.prepare(arm, [body], os.path.abspath(os.environ["VOLF_BACKPROJ"]))
_before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=WALK)
_new = [o for o in bpy.data.objects if o not in _before]
walk_arm = next(o for o in _new if o.type == "ARMATURE")
ACTION = walk_arm.animation_data.action
for o in _new: bpy.data.objects.remove(o)
arm.animation_data_create(); arm.animation_data.action = ACTION
if hasattr(arm.animation_data, "action_slot") and ACTION.slots: arm.animation_data.action_slot = ACTION.slots[0]
pb = arm.pose.bones
for p in pb: p.rotation_mode = "QUATERNION"

if NOHEAD:
    import bmesh
    gi = body.vertex_groups["Head"].index
    headv = {v.index for v in body.data.vertices if v.groups and max(v.groups, key=lambda g: g.weight).group == gi}
    bm = bmesh.new(); bm.from_mesh(body.data); bm.faces.ensure_lookup_table()
    kill = [f for f in bm.faces if sum(v.index in headv for v in f.verts) * 2 > len(f.verts)]
    bmesh.ops.delete(bm, geom=kill, context="FACES"); bm.to_mesh(body.data); bm.free()

# ---- VOLF_COLLAR="cx,rx,ry,z0,z1[,gap,flare]": standing coat collar the body lacks (art/foes_tools/collar.py)
if os.environ.get("VOLF_COLLAR"):
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "foes_tools")); import collar
    collar.add(arm, os.environ.get("VOLF_COLLAR_BONE", "Spine02"), *[float(v) for v in os.environ["VOLF_COLLAR"].split(",")], cap=float(os.environ.get("VOLF_COLLAR_CAP", "0")))

pivot = bpy.data.objects.new("pivot", None); bpy.context.collection.objects.link(pivot)
arm.parent = pivot
# uniform body scale about the foot point (ground origin): the 2D head stays the same size, so this sets head:body.
# weapons ride on arm.matrix_world, so they scale with the body and stay in the hand.
BODY_SCALE = float(os.environ.get("VOLF_BODY_SCALE", "1"))
pivot.scale = (BODY_SCALE,) * 3
sc = bpy.context.scene
sc.render.resolution_x = sc.render.resolution_y = RES
sc.render.film_transparent = True
sc.view_settings.view_transform = "Standard"
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = 16; sc.cycles.use_denoising = False

cam_d = bpy.data.cameras.new("cam"); cam_d.type = "ORTHO"; cam_d.ortho_scale = ORTHO
cam = bpy.data.objects.new("cam", cam_d); sc.collection.objects.link(cam); sc.camera = cam
pitch = math.radians(50); target = Vector((0, 0, 0.5))
cam.location = target + Vector((0, -math.cos(pitch) * 5, math.sin(pitch) * 5))
cam.rotation_euler = (math.radians(90) - pitch, 0, 0)
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 3.0
sc.collection.objects.link(sun); sun.rotation_euler = (math.radians(40), math.radians(-25), math.radians(-30))
world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9

# ---------------------------------------------------------------- weapon: rapier sheathed in the scabbard (no hand pass)
with bpy.data.libraries.load(os.path.join(HERE, "rapier.blend")) as (src, dst): dst.objects = list(src.objects)
for o in dst.objects: sc.collection.objects.link(o)
weapon = bpy.data.objects["Rapier"]; scabbard = bpy.data.objects["Scabbard"]
for m in bpy.data.materials:   # no environment to reflect: keep metals readable
    if m.name in ("steel", "gold") and m.use_nodes:
        m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.15

# ---------------------------------------------------------------- cel look (as render_keys.py)
SHADE, SHADE_AT, LINE_W, LINE_RGB = 0.62, 0.4, 0.006, (0.06, 0.035, 0.05)
def cel_material(m):
    nt = m.node_tree; N = nt.nodes; Lk = nt.links
    bsdf = next((n for n in N if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None: return
    col_in = bsdf.inputs["Base Color"]
    src = col_in.links[0].from_socket if col_in.links else None
    rgb = N.new("ShaderNodeRGB"); rgb.outputs[0].default_value = tuple(col_in.default_value)
    color = src or rgb.outputs[0]
    if BP: color = backproj.inject(BP, m, N, Lk, color)
    dif = N.new("ShaderNodeBsdfDiffuse"); s2r = N.new("ShaderNodeShaderToRGB"); Lk.new(dif.outputs[0], s2r.inputs[0])
    ramp = N.new("ShaderNodeValToRGB"); ramp.color_ramp.interpolation = "CONSTANT"
    e0, e1 = ramp.color_ramp.elements
    e0.position, e0.color = 0.0, (SHADE, SHADE, SHADE, 1); e1.position, e1.color = SHADE_AT, (1, 1, 1, 1)
    Lk.new(s2r.outputs[0], ramp.inputs[0])
    mul = N.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1.0
    Lk.new(color, mul.inputs[6]); Lk.new(ramp.outputs[0], mul.inputs[7])
    em = N.new("ShaderNodeEmission"); Lk.new(mul.outputs[2], em.inputs[0])
    out = next(n for n in N if n.type == "OUTPUT_MATERIAL")
    alpha = bsdf.inputs["Alpha"]
    if alpha.links:
        tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader")
        Lk.new(alpha.links[0].from_socket, mx.inputs[0]); Lk.new(tr.outputs[0], mx.inputs[1]); Lk.new(em.outputs[0], mx.inputs[2])
        Lk.new(mx.outputs[0], out.inputs[0])
    else:
        Lk.new(em.outputs[0], out.inputs[0])

if MODE == "cel":
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE_NEXT"
    for m in list(bpy.data.materials):
        if m.use_nodes: cel_material(m)
    ol = bpy.data.materials.new("outline"); ol.use_nodes = True
    N = ol.node_tree.nodes; N.clear(); em = N.new("ShaderNodeEmission"); em.inputs[0].default_value = (*LINE_RGB, 1)
    out = N.new("ShaderNodeOutputMaterial"); ol.node_tree.links.new(em.outputs[0], out.inputs[0]); ol.use_backface_culling = True
    for o in bpy.data.objects:
        if o.type != "MESH": continue
        o.data.materials.append(ol)
        sm = o.modifiers.new("outline", "SOLIDIFY")
        s = WEAPON_LEN if (weapon and (o in weapon.children_recursive or (scabbard and o in scabbard.children_recursive))) else 1.0
        sm.thickness = LINE_W / s / BODY_SCALE; sm.offset = 1.0; sm.use_flip_normals = True; sm.use_rim = False
        sm.material_offset = len(o.data.materials) - 1
else:   # grey check render
    grey = bpy.data.materials.new("grey"); grey.use_nodes = True
    grey.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.55, 0.55, 0.55, 1)
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.data.materials.clear(); o.data.materials.append(grey)
            for poly in o.data.polygons: poly.material_index = 0

# ---------------------------------------------------------------- posing
def upd(): bpy.context.view_layer.update()
pb = arm.pose.bones
arm.data.pose_position = "REST"; upd()
HIP_REST = pb["Hip"].matrix.copy(); HIP_REST_BONE = pb["Hip"].bone.matrix_local.copy()
arm.data.pose_position = "POSE"; upd()

def pose_at(t):
    """action at frame t (sub-frame), Hip moved back over its rest x/y (in place), height bob kept"""
    # sample the action, then detach it: render() re-evaluates animation and would undo the in-place fix
    arm.animation_data.action = ACTION
    if hasattr(arm.animation_data, "action_slot") and ACTION.slots: arm.animation_data.action_slot = ACTION.slots[0]
    f = math.floor(t); sc.frame_set(f, subframe=t - f); upd()
    basis = {p.name: (p.location.copy(), p.rotation_quaternion.copy(), p.scale.copy()) for p in pb}
    arm.animation_data.action = None
    if LOOPFIX and t != C0 and t != C1:   # spread the end->start mismatch over the cycle so frame n would equal frame 0
        u = (t - C0) / (C1 - C0); s0, e = LOOPREF
        for n, (l, q, sc_) in basis.items():
            basis[n] = (l + (s0[n][0] - e[n][0]) * u, Quaternion().slerp(s0[n][1] @ e[n][1].inverted(), u) @ q, sc_)
    for p in pb: p.location, p.rotation_quaternion, p.scale = basis[p.name]
    upd()
    hp = pb["Hip"]; m = hp.matrix.copy()
    m.translation.x, m.translation.y = HIP_REST.translation.x, HIP_REST.translation.y
    hp.matrix = m; upd()

def scabbard_matrix():
    """same left-hip scabbard as render_attack.py, turned with the pelvis"""
    d = Vector((0.78, -0.22, -0.58)).normalized()
    mouth = pb["L_Thigh"].head + Vector((-0.01, -0.06, 0.06))
    ref = Vector((0, 1, 0)); x = ref.cross(d).normalized(); y = d.cross(x)
    m = Matrix((x, y, d)).transposed()
    turn = (pb["Hip"].matrix.to_3x3() @ HIP_REST.to_3x3().inverted())
    m = (turn @ m).to_4x4()
    m.translation = mouth - (turn @ d) * 0.085 * WEAPON_LEN   # rapier.blend: sheath mouth sits 0.085 above the grip centre
    return m

# ---------------------------------------------------------------- render
LOOPFIX = os.environ.get("VOLF_LOOPFIX") == "1"
if LOOPFIX:
    def _snap(t):
        arm.animation_data.action = ACTION
        if hasattr(arm.animation_data, "action_slot") and ACTION.slots: arm.animation_data.action_slot = ACTION.slots[0]
        f = math.floor(t); sc.frame_set(f, subframe=t - f); upd()
        b = {p.name: (p.location.copy(), p.rotation_quaternion.copy()) for p in pb}
        arm.animation_data.action = None; return b
    LOOPREF = (_snap(C0), _snap(C1))
log = []; keys = []
for i in range(NF):
    t = C0 + (C1 - C0) * i / NF
    pose_at(t)
    keys.append(dict(name=os.environ.get("VOLF_KEYNAME", "걷기"), ms=MS, hit=False, shout=False, frame=round(t, 3)))
    for dname, yaw in DIRS.items():
        pivot.rotation_euler = (0, 0, math.radians(yaw)); upd()
        S = Matrix.Diagonal((WEAPON_LEN,) * 3).to_4x4()
        sm = arm.matrix_world @ scabbard_matrix() @ S
        scabbard.matrix_world = sm; weapon.matrix_world = sm   # rapier inside the scabbard, hilt out at the mouth
        if os.environ.get("VOLF_NOSHEATH") == "1":   # debug: hide scabbard + sheathed rapier
            for o in [scabbard, weapon] + list(scabbard.children_recursive) + list(weapon.children_recursive): o.hide_render = True
        upd()
        fn = os.path.join(OUT, f"{KEYSET}_{dname}_{i:02d}.png")
        sc.render.filepath = fn
        if not LOGONLY: bpy.ops.render.render(write_still=True)
        px = []
        for b in ("L_Foot", "R_Foot", "L_ToeBase", "R_ToeBase", "Head", "HeadTop", "R_Hand", "L_Hand", "R_Upperarm", "L_Upperarm"):
            p = pb["Head"] if b == "HeadTop" else pb[b]
            c = world_to_camera_view(sc, cam, arm.matrix_world @ (p.tail if b == "HeadTop" else p.head))
            px.append(f"{b}=({c.x*RES:.0f},{(1-c.y)*RES:.0f},d{c.z:.2f})")
        log.append(f"{KEYSET} {dname} {i} " + " ".join(px))
open(os.path.join(OUT, "feet.txt"), "w").write("\n".join(log))
import json
json.dump(keys, open(os.path.join(OUT, "keys.json"), "w", encoding="utf-8"), ensure_ascii=False)
print("RENDER_OK", RES)
