# npc3d copy of art/eda3d/blender/render_attack.py (companion attack/basic-motion renderer): same camera (50 deg, ortho 2.1,
# 896 px), same EEVEE 2-tone cel + solidify outline, same NOHEAD / back projection / clip handling. Additions for the NPCs:
#   keyset "idle:<who>"  : VOLF_CLIP idle (Tripo preset retarget, same range/loop-fix/12 fps as the companions' idle);
#                          both arms are replaced by that NPC's HOLD pose (kept relative to the chest, like VOLF_ARMS=ready)
#                          and the Blender props (tools/npc_props.py) ride on their anchor bones.
#   keyset "strike"      : Greta's hammer strike, stepped key poses built by IK from the rest pose (STRIKE_KEYS below).
#   Greta's hammer is the "weapon" for the head-layer pass (_swd.png), so it can go in front of the pasted head.
# Original header:
# Renders a Tripo-rigged chibi (no bought animation) in stepped attack key poses, 4 diagonal directions,
# from a 50-degree-down ortho camera. Same camera, cel look, head-card and weapon-layer method as
# volf3d/blender/render_keys.py, but every pose is built from the rest A-pose with analytic IK.
# usage: blender -b --python render_attack.py -- <rigged.glb> <outdir> <cel|check> <keys: thrust|cast|rest>
# env: VOLF_ORTHO (2.1), VOLF_RESK (2), VOLF_NOHEAD=1, VOLF_HEADS=<heads dir>, VOLF_LOGONLY=1
import bpy, sys, os, math
from mathutils import Vector, Matrix, Quaternion
from bpy_extras.object_utils import world_to_camera_view

args = sys.argv[sys.argv.index("--") + 1:]
GLB, OUT, MODE, KEYSET = args[0], os.path.abspath(args[1]), args[2], args[3]
# basic motions (same scene, look, weapon and head handling as the attack keys):
#   "combat:<thrust|cast>"  combat idle = that attack's first key ("전투 대기") + a small breath, VOLF_BREATH="n,hip_drop,chest_deg"
#   "clip:<name>"           poses from a Tripo clip VOLF_CLIP=<glb>, VOLF_CLIP_RANGE="c0,c1,n" (action frames, one cycle),
#                           Hip x/y pinned to rest (in place, height kept); VOLF_LOOPFIX=1 bends the cycle end onto its start;
#                           VOLF_GRIP_KEYS=<thrust|cast> puts that attack's weapon in the right hand with its first-key grip
MOTION, OUTNAME = None, KEYSET
WHO = os.environ.get("NPC_WHO", "")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import npc_props
if KEYSET.startswith("idle:"):
    MOTION, OUTNAME, WHO, KEYSET = "clip", "idle", KEYSET[5:], "rest"
elif KEYSET == "strike":
    MOTION, OUTNAME, WHO, KEYSET = "strike", "strike", "greta", "rest"
if KEYSET.startswith("combat:"): MOTION, KEYSET, OUTNAME = "combat", KEYSET[7:], "combat"
elif KEYSET.startswith("clip:"): MOTION, OUTNAME, KEYSET = "clip", KEYSET[5:], os.environ.get("VOLF_GRIP_KEYS", "rest")
#   "dash:<thrust>"         combat dash (stepped key poses, in place): that attack's first key -> crouch -> push off ->
#                           stretched low flight (held in game until contact; landing = the attack's first key). DASH_KEYS below.
elif KEYSET.startswith("dash:"): MOTION, KEYSET, OUTNAME = "dash", KEYSET[5:], "dash"
os.makedirs(OUT, exist_ok=True)
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "eda3d", "blender")   # companion assets
ORTHO = float(os.environ.get("VOLF_ORTHO", "2.1"))
RESK = float(os.environ.get("VOLF_RESK", "2"))
RES = round(round(256 / 1.2 * ORTHO) * RESK)
DIRS = eval(os.environ["VOLF_DIRS"]) if "VOLF_DIRS" in os.environ else {"FL": 45, "FR": 135, "BL": -45, "BR": -135}
LOGONLY = os.environ.get("VOLF_LOGONLY") == "1"
NOHEAD = os.environ.get("VOLF_NOHEAD", "0") == "1"

# ---------------------------------------------------------------- key tables
# Armature space: forward -X, character's right +Y, up +Z.
# R/L hand = (direction from that shoulder, reach as a fraction of the full arm length)
# weapon axis = direction the weapon points (rapier: pommel->tip, staff: foot->crystal)
# yaw deg (+ = turn left, brings the right shoulder forward), lean deg (+ = forward), hip drop,
# step = (right foot forward, left foot forward) in units, weapon scale multiplier.
K = lambda name, ms, R, ax, L, yaw, lean, drop, step, ws=1.0, hit=False, shout=False: dict(
    name=name, ms=ms, R=R, ax=ax, L=L, yaw=yaw, lean=lean, drop=drop, step=step, ws=ws, hit=hit, shout=shout)
KEYS = {
    # Lucien: one-handed rapier thrust, right foot leads (fencing lunge)
    "thrust": [
        K("전투 대기", 60,   ((-0.70, 0.20, -0.68), 0.85), (-0.88, -0.12, -0.22), ((0.45, -0.45, 0.77), 0.95), 25,  3, 0.020, (0.06, -0.03)),
        K("당김", 120,       ((0.15, 0.55, -0.82), 0.70),  (-0.96, -0.06, 0.05),  ((0.45, -0.45, 0.77), 0.95), 15, -3, 0.045, (0.06, -0.03)),
        K("팔 먼저", 40,     ((-1.0, -0.06, -0.10), 1.0),  (-1.0, -0.05, -0.05),  ((0.55, -0.50, 0.60), 0.95), 30,  4, 0.030, (0.06, -0.03), shout=True),
        K("런지", 100,       ((-1.0, -0.05, -0.04), 1.0),  (-1.0, -0.03, -0.02),  ((0.70, -0.50, -0.30), 1.0), 35, 14, 0.070, (0.20, -0.06), ws=1.10, hit=True, shout=True),
        K("유지", 80,        ((-1.0, -0.05, -0.06), 1.0),  (-1.0, -0.03, -0.04),  ((0.70, -0.50, -0.30), 1.0), 35, 12, 0.068, (0.20, -0.06), ws=1.10, shout=True),
        K("회복", 120,       ((-0.85, 0.10, -0.45), 0.90), (-0.92, -0.10, -0.15), ((0.50, -0.45, 0.50), 0.95), 28,  6, 0.040, (0.12, -0.04)),
        K("대기로", 80,      ((-0.72, 0.18, -0.66), 0.86), (-0.88, -0.12, -0.20), ((0.45, -0.45, 0.75), 0.95), 24,  3, 0.022, (0.06, -0.03)),
    ],
    # Eda: staff in the right hand, ranged shot, left foot steps
    "cast": [
        K("전투 대기", 60,   ((-0.25, 0.75, -0.62), 0.85), (-0.12, 0.22, 0.97),   ((0.00, -0.35, -0.94), 0.95), 10,  0, 0.015, (0.00, 0.03)),
        K("모으기", 300,     ((-0.45, 0.30, -0.60), 0.55),  (0.35, 0.35, 0.87),   ((-0.70, 0.40, -0.45), 0.65), -15, -4, 0.035, (0.00, 0.03)),
        K("내밀기", 80,      ((-0.85, 0.00, -0.30), 0.85),  (-0.60, 0.00, 0.80),  ((0.40, -0.50, -0.60), 0.90),  0,  4, 0.030, (0.00, 0.06), shout=True),
        K("발사", 100,       ((-1.0, 0.00, 0.00), 1.0),     (-0.95, 0.00, 0.30),  ((0.60, -0.50, -0.40), 1.0),  15, 10, 0.045, (0.00, 0.13), hit=True, shout=True),
        K("반동", 120,       ((-0.85, 0.05, 0.10), 0.85),   (-0.55, 0.00, 0.85),  ((0.40, -0.50, -0.60), 0.90),  8,  0, 0.030, (0.00, 0.11), shout=True),
        K("복귀", 120,       ((-0.30, 0.70, -0.65), 0.85),  (-0.18, 0.20, 0.96),  ((0.05, -0.38, -0.92), 0.95), 10,  1, 0.018, (0.00, 0.05)),
    ],
    "rest": [K("A자", 0, None, None, None, 0, 0, 0, (0, 0))],
}[KEYSET]
WEAPON = {"thrust": "rapier", "cast": "staff", "rest": os.environ.get("VOLF_WEAPON", "none")}[KEYSET]
WEAPON_LEN = float(os.environ.get("VOLF_WEAPON_LEN", {"rapier": "0.55", "staff": "1.0"}.get(WEAPON, "1")))
GRIP_KEY = KEYS[0]
if MOTION == "combat":
    _n, _drop, _deg = [float(v) for v in os.environ.get("VOLF_BREATH", "6,0.008,2").split(",")]
    KEYS = []
    for _i in range(int(_n)):
        _w = (1 - math.cos(2 * math.pi * _i / _n)) / 2   # 0 -> 1 -> 0
        KEYS.append(dict(GRIP_KEY, name="전투 대기", ms=int(os.environ.get("VOLF_MS", "150")), hit=False, shout=False,
                         drop=GRIP_KEY["drop"] + _drop * _w, breath=_deg * _w))
elif MOTION == "dash":
    # Body numbers are the same for every character (volf3d/blender/render_keys.py DASH_KEYS uses the same ones):
    # pitch = whole-body forward tilt about the hip (deg), lift = (right foot, left foot) height off the ground;
    # a lifted foot is left pointed (not flattened). Arms/weapon are this character's own.
    D = lambda name, ms, R, ax, L, yaw, lean, drop, step, pitch, lift, shout=False: dict(
        K(name, ms, R, ax, L, yaw, lean, drop, step, shout=shout), pitch=pitch, lift=lift)
    DASH_KEYS = {
        # Lucien: right foot leads, left (rear) foot pushes off; rapier tip leads the flight
        "thrust": [
            dict(GRIP_KEY, name="전투 대기", ms=80),
            D("웅크림", 140,  ((-0.55, 0.30, -0.78), 0.75), (-0.90, -0.10, -0.30), ((0.55, -0.45, 0.65), 0.95), 28, 16, 0.150, (0.10, -0.10),  8, (0.00, 0.00)),
            D("박차기", 70,   ((-0.92, 0.10, -0.35), 0.95), (-0.96, -0.06, -0.18), ((0.75, -0.45, 0.40), 1.00), 22,  8, 0.060, (0.16, -0.16), 24, (0.07, 0.00), shout=True),
            D("뻗기", 60,     ((-1.00, 0.00, -0.12), 1.00), (-1.00, -0.03, -0.06), ((0.85, -0.40, 0.25), 1.00), 18,  6, -0.040, (0.14, -0.26), 34, (0.12, 0.06), shout=True),
            D("날기", 100,    ((-1.00, -0.02, -0.12), 1.00), (-1.00, -0.03, -0.05), ((0.85, -0.45, 0.20), 1.00), 18,  4, -0.060, (0.10, -0.24), 38, (0.16, 0.12), shout=True),
        ],
    }
    KEYS = DASH_KEYS[KEYSET]
elif MOTION == "clip":
    _c0, _c1, _n = [float(v) for v in os.environ["VOLF_CLIP_RANGE"].split(",")]
    KEYS = [dict(name=os.environ.get("VOLF_KEYNAME", OUTNAME), ms=round(1000 / float(os.environ.get("VOLF_FPS", "12"))),
                 hit=False, shout=False, ws=1.0, t=_c0 + (_c1 - _c0) * _i / _n, u=_i / _n) for _i in range(int(_n))]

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
    sys.path.insert(0, os.path.join(HERE, "..", "..", "foes_tools")); import backflat
    backflat.flatten(body, [[float(v) for v in b.split(",")] for b in os.environ["VOLF_BACKFLAT"].split(";")])
BP = None
if os.environ.get("VOLF_BACKPROJ"):
    sys.path.insert(0, os.path.join(HERE, "..", "..", "foes_tools")); import backproj
    BP = backproj.prepare(arm, [body], os.path.abspath(os.environ["VOLF_BACKPROJ"]))
if arm.animation_data: arm.animation_data.action = None
pb = arm.pose.bones
for p in pb: p.rotation_mode = "QUATERNION"
CLIP_ACTION = None
if MOTION == "clip":
    _before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.environ["VOLF_CLIP"])
    _new = [o for o in bpy.data.objects if o not in _before]
    CLIP_ACTION = next(o for o in _new if o.type == "ARMATURE").animation_data.action
    for o in _new: bpy.data.objects.remove(o)
    arm.animation_data_create()

if NOHEAD:
    import bmesh
    gi = body.vertex_groups["Head"].index
    headv = {v.index for v in body.data.vertices if v.groups and max(v.groups, key=lambda g: g.weight).group == gi}
    bm = bmesh.new(); bm.from_mesh(body.data); bm.faces.ensure_lookup_table()
    kill = [f for f in bm.faces if sum(v.index in headv for v in f.verts) * 2 > len(f.verts)]
    bmesh.ops.delete(bm, geom=kill, context="FACES"); bm.to_mesh(body.data); bm.free()

# ---- VOLF_COLLAR="cx,rx,ry,z0,z1[,gap,flare]": standing coat collar the body lacks (art/foes_tools/collar.py)
if os.environ.get("VOLF_COLLAR"):
    sys.path.insert(0, os.path.join(HERE, "..", "..", "foes_tools")); import collar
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

# ---------------------------------------------------------------- weapon
weapon = scabbard = None
if WEAPON != "none":
    blend = os.path.join(HERE, "rapier.blend") if WEAPON == "rapier" else os.path.join(HERE, "..", "..", "eda3d", "blender", "staff.blend")
    blend = os.environ.get("VOLF_WEAPON_BLEND", blend)
    with bpy.data.libraries.load(blend) as (src, dst): dst.objects = list(src.objects)
    for o in dst.objects: sc.collection.objects.link(o)
    weapon = bpy.data.objects["Rapier" if WEAPON == "rapier" else "Staff"]
    scabbard = bpy.data.objects.get("Scabbard")
    for m in bpy.data.materials:   # no environment to reflect: keep metals readable
        if m.name in ("steel", "gold") and m.use_nodes:
            m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.15

# ---------------------------------------------------------------- NPC hold poses + props
# HOLD: hand direction from that shoulder (armature space: forward -X, right +Y, up +Z) and reach (fraction of the arm).
# PROPS: (prop, anchor bone, placer) - placer(pb) gives the prop matrix in armature space in the hold pose;
#        the prop then keeps that matrix relative to its anchor bone in every frame (all directions alike).
def _grip(s): return (pb[f"{s}_Hand"].head + pb[f"{s}_Mid1"].head) / 2 if f"{s}_Mid1" in pb else pb[f"{s}_Hand"].head
def _mid(): return (_grip("R") + _grip("L")) / 2
def _M(p, rot=(0, 0, 0)):
    from mathutils import Euler
    return Matrix.Translation(p) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()
def hammer_matrix(G, ax):
    """hammer frame at grip G, +Z along ax, head long axis in the swing plane (X/Z), so a face strikes down"""
    ax = Vector(ax).normalized(); x = ax.cross(Vector((0, 1, 0)))
    if x.length < 1e-4: x = Vector((1, 0, 0))
    x.normalize(); y = ax.cross(x)
    m = Matrix((x, y, ax)).transposed().to_4x4(); m.translation = G; return m
NPC_TABLE = {
    # SD arms are shorter than the robe is deep: hands reach as far forward as they go (at the tome's sides) and the
    # tome sits on the chest front (measured robe front x=-0.146 at z=0.40), so it is never swallowed by the robe
    "orin":   dict(R=((-0.13, -0.044, -0.075), 0.97), L=((-0.13, 0.044, -0.075), 0.97),
                   props=[("tome", "Spine02", lambda: _M(Vector((-0.175, 0, 0.425)), (0, -8, 0)), 1.3)]),
    # as Orin: hands as far forward as they go, the open ledger on the coat front (measured front x=-0.147 at z=0.45)
    "henrik": dict(R=((-0.13, -0.05, -0.08), 0.97), L=((-0.13, 0.05, -0.08), 0.97),
                   props=[("openbook", "Spine02", lambda: _M(Vector((-0.18, 0, 0.43)), (0, 45, 0)), 1.3)]),   # +Y tilt = pages up to the camera
    # flour sack hugged to the chest (overall front x=-0.106 at z=0.45), hands at its sides as Orin/Henrik
    "nina":   dict(R=((-0.10, -0.04, -0.11), 0.97), L=((-0.10, 0.04, -0.11), 0.97),
                   props=[("sack", "Spine02", lambda: _M(Vector((-0.15, 0, 0.42))), 1.3)]),
    # lantern hand forward-left at the skirt's front corner (skirt radius ~0.19 at z 0.3; hand radius 0.22), so the lantern
    # hangs outside the skirt: in front in FL/FR, beside it in BL/BR (a straight side hold hid it behind the skirt edge)
    "marta":  dict(R=((-0.75, 0.15, -0.62), 0.75), L=((-0.12, -0.08, -0.08), 0.98),
                   props=[("tray", "R_Hand", lambda: _M(_grip("R") + Vector((-0.03, -0.02, 0.012)))),
                          ("lantern", "L_Hand", lambda: _M(_grip("L") + Vector((0, 0, 0.012))), 1.8)]),
    "tobias": dict(R=((-0.30, 0.45, -0.85), 0.9), L=((-0.25, -0.55, -0.80), 0.95),   # hands out past the robe so bell/coil hang free
                   props=[("bell", "R_Hand", lambda: _M(_grip("R")), 1.8),
                          ("rope", "L_Hand", lambda: _M(_grip("L") + Vector((0, 0, 0.012)), (0, 0, 90)), 1.6)]),
    # hammer on the right shoulder, tilted well OUT to her right so it clears the big pasted head in all 4 directions
    # (an upright carry hid it behind the head in FL/BL/BR and flickered in FR with the breathing); left hand on the hip
    "greta":  dict(R=((-0.45, 0.45, 0.05), 0.62), L=((0.05, -0.55, -0.83), 0.50),
                   props=[("hammer", "R_Hand", lambda: hammer_matrix(_grip("R"), (0.25, 0.80, 0.55)))]),
}
NPC = NPC_TABLE.get(WHO)
for k_, v_ in eval(os.environ.get("NPC_HOLD", "{}")).items(): NPC[k_] = v_   # tuning override, e.g. {"R": (...)}
PROPS = []
if NPC:
    for pn, anchor, placer, *size in NPC["props"]:
        root = npc_props.BUILD[pn]()
        if size:   # enlarge the prop's meshes about its hold point (mesh data, so the outline width stays the same)
            for c in root.children_recursive:
                if c.type == "MESH":
                    for v in c.data.vertices: v.co *= size[0]
        PROPS.append(dict(name=pn, root=root, anchor=anchor, placer=placer, rel=None))
    if WHO == "greta":   # the hammer is the weapon of the head-layer pass
        weapon = next(p["root"] for p in PROPS if p["name"] == "hammer"); WEAPON_LEN = 1.0
        PROPS = [p for p in PROPS if p["name"] != "hammer"]
        HAMMER = dict(anchor="R_Hand", rel=None)

# ---------------------------------------------------------------- head card + weapon-layer blockers (as render_keys.py)
occluder = headcard = None
HEADS_DIR = os.environ.get("VOLF_HEADS", os.path.join(HERE, "..", "heads"))
HEAD_SCALE, HEAD_ANCHOR_V = 0.26 * RESK, 0.80     # must match the paste_keys scale (0.52 at RESK 2)
head_mats = {}
if NOHEAD and weapon:
    hm = bpy.data.materials.new("holdout"); hm.use_nodes = True
    hn = hm.node_tree.nodes; hn.clear(); ho = hn.new("ShaderNodeHoldout"); oo = hn.new("ShaderNodeOutputMaterial")
    hm.node_tree.links.new(ho.outputs[0], oo.inputs[0])
    occluder = body.copy(); occluder.data = body.data.copy(); occluder.name = "occluder"
    bpy.context.collection.objects.link(occluder)
    occluder.data.materials.clear(); occluder.data.materials.append(hm)
    for poly in occluder.data.polygons: poly.material_index = 0
    km = bpy.data.materials.new("handkey"); km.use_nodes = True
    kn = km.node_tree.nodes; kn.clear(); ke = kn.new("ShaderNodeEmission"); ke.inputs[0].default_value = (1, 0, 1, 1)
    ko = kn.new("ShaderNodeOutputMaterial"); km.node_tree.links.new(ke.outputs[0], ko.inputs[0])
    occluder.data.materials.append(km)
    HANDG = {g.index for g in occluder.vertex_groups
             if g.name[:2] in ("L_", "R_") and any(t in g.name for t in ("Forearm", "Elbow", "Hand", "Pinky", "Ring", "Mid", "Index", "Thumb"))}
    hv = {v.index for v in occluder.data.vertices if v.groups and max(v.groups, key=lambda g: g.weight).group in HANDG}
    for poly in occluder.data.polygons:
        if sum(i in hv for i in poly.vertices) * 2 > len(poly.vertices): poly.material_index = 1
    occluder.hide_render = True
    bpy.ops.mesh.primitive_plane_add(size=1); headcard = bpy.context.object; headcard.name = "headcard"; headcard.hide_render = True
    for f in os.listdir(HEADS_DIR):
        if not (f.startswith("head_") and f.endswith(".png")): continue
        img = bpy.data.images.load(os.path.join(HEADS_DIR, f))
        m = bpy.data.materials.new(f); m.use_nodes = True
        N = m.node_tree.nodes; N.clear(); Lk = m.node_tree.links
        tx = N.new("ShaderNodeTexImage"); tx.image = img
        if hasattr(m, "surface_render_method"): m.surface_render_method = "DITHERED"
        tr = N.new("ShaderNodeBsdfTransparent"); hd = N.new("ShaderNodeHoldout"); mx = N.new("ShaderNodeMixShader")
        out = N.new("ShaderNodeOutputMaterial")
        Lk.new(tx.outputs["Alpha"], mx.inputs[0]); Lk.new(tr.outputs[0], mx.inputs[1]); Lk.new(hd.outputs[0], mx.inputs[2])
        Lk.new(mx.outputs[0], out.inputs[0])
        _, d, e = f[:-4].split("_")
        head_mats[(d, e)] = (m, img.size[0], img.size[1])

def place_headcard(dname, key):
    m, w, h = head_mats[(dname, "shout" if key["shout"] else "neutral")]
    headcard.data.materials.clear(); headcard.data.materials.append(m)
    upw = RES / ORTHO
    W, H = w * HEAD_SCALE / upw, h * HEAD_SCALE / upw
    cm = cam.matrix_world.to_3x3(); up = cm.col[1]
    neck = arm.matrix_world @ pb["Head"].head
    headcard.matrix_world = Matrix.Translation(neck + up * (H * (HEAD_ANCHOR_V - 0.5))) @ cm.to_4x4() @ Matrix.Diagonal((W, H, 1, 1))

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
        if m.use_nodes and m.name not in ("holdout", "handkey") and not m.name.startswith("head_"): cel_material(m)
    ol = bpy.data.materials.new("outline"); ol.use_nodes = True
    N = ol.node_tree.nodes; N.clear(); em = N.new("ShaderNodeEmission"); em.inputs[0].default_value = (*LINE_RGB, 1)
    out = N.new("ShaderNodeOutputMaterial"); ol.node_tree.links.new(em.outputs[0], out.inputs[0]); ol.use_backface_culling = True
    for o in bpy.data.objects:
        if o.type != "MESH" or o.name in ("occluder", "headcard"): continue
        o.data.materials.append(ol)
        sm = o.modifiers.new("outline", "SOLIDIFY")
        s = WEAPON_LEN if (weapon and (o in weapon.children_recursive or (scabbard and o in scabbard.children_recursive))) else 1.0
        sm.thickness = LINE_W / s / BODY_SCALE; sm.offset = 1.0; sm.use_flip_normals = True; sm.use_rim = False
        sm.material_offset = len(o.data.materials) - 1
else:   # grey check render
    grey = bpy.data.materials.new("grey"); grey.use_nodes = True
    grey.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.55, 0.55, 0.55, 1)
    for o in bpy.data.objects:
        if o.type == "MESH" and o.name not in ("occluder", "headcard"):
            o.data.materials.clear(); o.data.materials.append(grey)
            for poly in o.data.polygons: poly.material_index = 0

# ---------------------------------------------------------------- posing helpers
def upd(): bpy.context.view_layer.update()

def rot_about(pbone, pivot_pt, q):
    pbone.matrix = Matrix.Translation(pivot_pt) @ q.to_matrix().to_4x4() @ Matrix.Translation(-pivot_pt) @ pbone.matrix
    upd()

def set_leg(th, ca, ft, T):
    """analytic two-bone IK (as render_keys.py): bend the middle joint so root-end distance fits, then swing to T"""
    H, Kn, F = th.head.copy(), ca.head.copy(), ft.head.copy()
    a, b = (Kn - H).length, (F - Kn).length
    d = min(max((T - H).length, abs(a - b) + 1e-4), a + b - 1e-4)
    n = (Kn - H).cross(F - Kn)
    if n.length < 1e-6: n = Vector((0, 1, 0))
    n.normalize()
    best = None
    for k in range(-720, 721):
        ang = math.pi * k / 720
        Fm = Kn + Quaternion(n, ang) @ (F - Kn)
        key = (round(abs((Fm - H).length - d), 3), abs(ang))
        if best is None or key < best[0]: best = (key, ang)
    rot_about(ca, Kn, Quaternion(n, best[1]))
    rot_about(th, H, (ft.head - H).rotation_difference(T - H))

def reset_pose():
    for p in pb:
        p.rotation_quaternion = Quaternion(); p.location = (0, 0, 0); p.scale = (1, 1, 1)
    upd()

ARM_LEN = {s: (pb[f"{s}_Forearm"].head - pb[f"{s}_Upperarm"].head).length + (pb[f"{s}_Hand"].head - pb[f"{s}_Forearm"].head).length for s in "LR"}
reset_pose()
REST_FEET = {s: pb[f"{s}_Foot"].matrix.copy() for s in "LR"}
STANCE_SPREAD = float(os.environ.get("VOLF_SPREAD", "0.03"))   # feet a little wider than the A-pose

def bend_arm_plane(side, T):
    """IK an arm to T; elbows bend down/back (the rest A-pose arm is almost straight, so seed a bend first)"""
    up, fo, ha = pb[f"{side}_Upperarm"], pb[f"{side}_Forearm"], pb[f"{side}_Hand"]
    # seed: a small elbow bend toward the back so the IK has a plane (elbow points back/down)
    E = fo.head.copy(); axis = (E - up.head).cross(Vector((1, 0, 0))).normalized()
    rot_about(fo, E, Quaternion(axis, math.radians(-20 if side == "R" else 20)))
    set_leg(up, fo, ha, T)

def weapon_matrix(ax):
    """weapon frame at the right hand's grip point; +Z along ax"""
    G = (pb["R_Hand"].head + pb["R_Mid1"].head) / 2 if "R_Mid1" in pb else pb["R_Hand"].head
    ax = Vector(ax).normalized()
    ref = Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))
    x = ref.cross(ax).normalized(); y = ax.cross(x)
    m = Matrix((x, y, ax)).transposed().to_4x4(); m.translation = G
    return m

def scabbard_matrix():
    """empty scabbard on the LEFT hip, mouth at the belt, tip down-back"""
    d = Vector((0.78, -0.22, -0.58)).normalized()
    mouth = pb["L_Thigh"].head + Vector((-0.01, -0.06, 0.06))
    ref = Vector((0, 1, 0)); x = ref.cross(d).normalized(); y = d.cross(x)
    m = Matrix((x, y, d)).transposed().to_4x4()
    m.translation = mouth - d * 0.085 * WEAPON_LEN   # rapier.blend: sheath mouth sits 0.085 above the grip centre
    return m

def clip_basis(t):
    """local pose of every bone at clip frame t (sub-frame); action detached afterwards"""
    arm.animation_data.action = CLIP_ACTION
    if hasattr(arm.animation_data, "action_slot") and CLIP_ACTION.slots: arm.animation_data.action_slot = CLIP_ACTION.slots[0]
    f = math.floor(t); sc.frame_set(f, subframe=t - f); upd()
    b = {p.name: (p.location.copy(), p.rotation_quaternion.copy()) for p in pb}
    arm.animation_data.action = None
    return b

def apply_clip(k):
    """clip pose at k["t"], loop-fixed, hip pinned over its rest x/y; weapon follows the right hand with the first-key grip"""
    reset_pose()
    b = clip_basis(k["t"])
    if os.environ.get("VOLF_LOOPFIX") == "1":
        e, s0 = clip_basis(_c1), clip_basis(_c0)
        for n, (l, q) in b.items():   # spread the end->start mismatch over the cycle so frame n would equal frame 0
            dq = s0[n][1] @ e[n][1].inverted(); dl = s0[n][0] - e[n][0]
            b[n] = (l + dl * k["u"], Quaternion().slerp(dq, k["u"]) @ q)
    for p in pb: p.location, p.rotation_quaternion = b[p.name]
    upd()
    hp = pb["Hip"]; m = hp.matrix.copy()
    m.translation.x, m.translation.y = HIP_REST.translation.x, HIP_REST.translation.y
    hp.matrix = m; upd()
    if HOLD_ARMS:    # NPC: both arms in the hold pose (relative to the chest), props/hammer follow their bones
        for n, q in HOLD_ARMS.items(): pb[n].rotation_quaternion = q.copy(); pb[n].location = (0, 0, 0)
        upd()
        return pb["R_Hand"].matrix @ HAMMER["rel"] if weapon else None
    if HOLD_ARM:     # VOLF_HOLD=side: right arm mostly in the side-hold pose (VOLF_HOLD_SWING of the clip swing kept)
        for n, q in HOLD_ARM.items(): pb[n].rotation_quaternion = q.slerp(pb[n].rotation_quaternion, HOLD_SWING)
        upd()
        ax = Vector(HOLD_AX).normalized()
        if HOLD_FOLLOW:   # staff lean follows the hand: part of the hand's turn since the hold pose is applied to the axis
            af = (pb["R_Hand"].matrix.to_3x3() @ HOLD_AX_LOCAL).normalized()
            ax = (ax * (1 - HOLD_FOLLOW) + af * HOLD_FOLLOW).normalized()
        wm = weapon_matrix(ax) if weapon else None
        if wm is not None:   # staff foot never below the ground: slide the staff up through the hand
            ax = wm.to_3x3().col[2].normalized()
            low = (wm @ Vector((0, 0, WEAPON_FOOT * WEAPON_LEN))).z
            if low < HOLD_FOOT_Z: wm.translation += ax * (HOLD_FOOT_Z - low) / max(ax.z, 0.2)
        return wm
    if READY_ARMS:   # VOLF_ARMS=ready (dash): both arms keep the first key's pose relative to the chest, weapon with them
        for n, q in READY_ARMS.items(): pb[n].rotation_quaternion = q.copy(); pb[n].location = (0, 0, 0)
        upd()
        return pb["Spine02"].matrix @ READY_WREL if weapon else None
    return pb["R_Hand"].matrix @ GRIP_REL if weapon else None

def apply_strike(k):
    """Greta's hammer strike: body as apply_key (drop, lean, yaw, planted feet), both hands on the handle:
    right hand at the grip G (offset from the shoulder midpoint in arm lengths), left hand 0.075 lower on the handle."""
    reset_pose()
    rstep, lstep = k["step"]
    hp = pb["Hip"]; m = hp.matrix.copy(); m.translation.z -= k["drop"]; hp.matrix = m; upd()
    sp = pb["Spine01"]
    rot_about(sp, sp.head.copy(), Quaternion(Vector((0, 0, 1)), math.radians(k["yaw"])) @ Quaternion(Vector((0, 1, 0)), -math.radians(k["lean"])))
    for s, st, out in (("R", rstep, 1), ("L", lstep, -1)):
        fm = REST_FEET[s].copy(); fm.translation.x -= st; fm.translation.y += out * STANCE_SPREAD
        set_leg(pb[f"{s}_Thigh"], pb[f"{s}_Calf"], pb[f"{s}_Foot"], fm.translation.copy()); pb[f"{s}_Foot"].matrix = fm; upd()
    A = (ARM_LEN["R"] + ARM_LEN["L"]) / 2
    C = (pb["R_Upperarm"].head + pb["L_Upperarm"].head) / 2
    ax = Vector(k["ax"]).normalized()
    G = C + Vector(k["G"]) * A
    bend_arm_plane("R", G); bend_arm_plane("L", G - ax * 0.075)
    return hammer_matrix(_grip("R"), ax)

S_ = lambda name, ms, G, ax, lean, drop, yaw=0, hit=False, shout=False: dict(name=name, ms=ms, G=G, ax=ax, lean=lean, drop=drop,
        yaw=yaw, step=(0.02, -0.02), ws=1.0, hit=hit, shout=shout)
STRIKE_KEYS = [   # G = grip offset from the shoulder midpoint in arm lengths (fwd -X, right +Y, up +Z); ax = handle -> head
    # raised over the RIGHT shoulder (not straight up), so the hammer stays clear of the big pasted head in every direction
    S_("들기 전", 150, (-0.75, 0.10, -0.55), (-0.35, 0.0, 0.94),  3, 0.010),
    S_("들기", 140,    (-0.25, 0.80, 0.25),  (0.25, 0.85, 0.47), -4, 0.000, yaw=-15),
    S_("정점", 90,     (-0.05, 0.75, 0.45),  (0.55, 0.75, 0.38), -8, 0.000, yaw=-20, shout=True),
    S_("내려치기", 70, (-0.85, 0.10, -0.15), (-0.95, -0.05, -0.32), 16, 0.045, yaw=6, hit=True, shout=True),
    S_("반동", 140,    (-0.82, 0.10, -0.08), (-0.93, -0.05, -0.20), 13, 0.038, yaw=6, shout=True),
    S_("회복", 150,    (-0.80, 0.10, -0.45), (-0.60, 0.0, 0.80),   6, 0.020),
]
if MOTION == "strike": KEYS = STRIKE_KEYS

def apply_key(k):
    if MOTION == "strike": return apply_strike(k)
    if MOTION == "clip": return apply_clip(k)
    reset_pose()
    if k["R"] is None: return weapon_matrix((0, 0, 1)) if weapon else None
    rstep, lstep = k["step"]
    hp = pb["Hip"]; m = hp.matrix.copy()
    m.translation.z -= k["drop"]; m.translation.x -= (rstep + lstep) * 0.4   # body follows the stepping feet by 40%
    hp.matrix = m; upd()
    if k.get("pitch"):    # dash: whole body tips forward about the hip (legs are re-aimed by the IK below)
        rot_about(hp, hp.head.copy(), Quaternion(Vector((0, 1, 0)), -math.radians(k["pitch"])))
    sp = pb["Spine01"]
    rot_about(sp, sp.head.copy(), Quaternion(Vector((0, 0, 1)), math.radians(k["yaw"])) @ Quaternion(Vector((0, 1, 0)), -math.radians(k["lean"])))
    if k.get("breath"):   # combat idle breath: chest dips forward a little (Spine02), arms follow through the IK below
        s2 = pb["Spine02"]; rot_about(s2, s2.head.copy(), Quaternion(Vector((0, 1, 0)), -math.radians(k["breath"])))
    lift = dict(zip("RL", k.get("lift", (0, 0))))
    for s, st, out in (("R", rstep, 1), ("L", lstep, -1)):
        fm = REST_FEET[s].copy(); fm.translation.x -= st; fm.translation.y += out * STANCE_SPREAD; fm.translation.z += lift[s]
        set_leg(pb[f"{s}_Thigh"], pb[f"{s}_Calf"], pb[f"{s}_Foot"], fm.translation.copy())
        if lift[s] <= 0: pb[f"{s}_Foot"].matrix = fm   # planted foot stays flat; a lifted foot keeps the leg's angle
        upd()
    for s in "RL":
        d, reach = k[s]
        S = pb[f"{s}_Upperarm"].head.copy()
        bend_arm_plane(s, S + Vector(d).normalized() * ARM_LEN[s] * reach)
    return weapon_matrix(k["ax"]) if weapon else None

# ---------------------------------------------------------------- render
reset_pose(); HIP_REST = pb["Hip"].matrix.copy()
if MOTION == "clip" and weapon and not NPC:   # grip = weapon frame relative to the right hand in the attack's first key
    _m = MOTION; MOTION = None; _wm0 = apply_key(GRIP_KEY); MOTION = _m
    GRIP_REL = pb["R_Hand"].matrix.inverted() @ _wm0
READY_ARMS = None
if MOTION == "clip" and os.environ.get("VOLF_ARMS") == "ready" and not NPC:
    _m = MOTION; MOTION = None; _wm0 = apply_key(GRIP_KEY); MOTION = _m
    READY_ARMS = {p.name: p.rotation_quaternion.copy() for p in pb if p.name[:2] in ("L_", "R_")
                  and not any(t in p.name for t in ("Thigh", "Calf", "Foot", "Toe"))}
    if weapon: READY_WREL = pb["Spine02"].matrix.inverted() @ _wm0
# VOLF_HOLD=side (map idle/walk with a long staff): right hand at the side, out past the leg, staff upright with its foot
# outside the leg. VOLF_HOLD_DIR = hand direction from the right shoulder, VOLF_HOLD_REACH = fraction of the arm length,
# VOLF_HOLD_AX = staff axis foot->top (armature space), VOLF_HOLD_SWING = share of the clip's arm swing kept.
HOLD_ARM = None
if MOTION == "clip" and os.environ.get("VOLF_HOLD") == "side":
    HOLD_SWING = float(os.environ.get("VOLF_HOLD_SWING", "0.25"))
    HOLD_AX = eval(os.environ.get("VOLF_HOLD_AX", "(-0.05, -0.10, 1.0)"))
    HOLD_FOOT_Z = float(os.environ.get("VOLF_HOLD_FOOT_Z", "0.01"))
    WEAPON_FOOT = float(os.environ.get("VOLF_WEAPON_FOOT", "-0.42"))   # staff.blend: foot end on the local axis (unscaled)
    reset_pose()
    _S = pb["R_Upperarm"].head.copy()
    bend_arm_plane("R", _S + Vector(eval(os.environ.get("VOLF_HOLD_DIR", "(-0.20, 0.70, -0.68)"))).normalized()
                   * ARM_LEN["R"] * float(os.environ.get("VOLF_HOLD_REACH", "0.9")))
    HOLD_ARM = {n: pb[n].rotation_quaternion.copy() for n in ("R_Upperarm", "R_Forearm", "R_Hand")}
    HOLD_FOLLOW = float(os.environ.get("VOLF_HOLD_FOLLOW", "0"))   # 0 = staff axis fixed, 1 = turns fully with the hand
    upd(); HOLD_AX_LOCAL = pb["R_Hand"].matrix.to_3x3().inverted() @ Vector(HOLD_AX).normalized()
    reset_pose()
HOLD_ARMS = None
if NPC:
    reset_pose()
    for s_ in "RL":
        d_, r_ = NPC[s_]
        bend_arm_plane(s_, pb[f"{s_}_Upperarm"].head.copy() + Vector(d_).normalized() * ARM_LEN[s_] * r_)
    upd()
    HOLD_ARMS = {p.name: p.rotation_quaternion.copy() for p in pb if p.name[:2] in ("L_", "R_")
                 and not any(t in p.name for t in ("Thigh", "Calf", "Foot", "Toe"))}
    for P in PROPS: P["rel"] = pb[P["anchor"]].matrix.inverted() @ P["placer"]()
    if WHO == "greta":
        HAMMER["rel"] = pb["R_Hand"].matrix.inverted() @ next(e[2] for e in NPC["props"] if e[0] == "hammer")()
    reset_pose()
# VOLF_OVERLAP=1: per key, triangles of the body crossing the weapon (art/foes_tools/meshcheck.py) -> overlap.txt.
# The holding hand (right forearm, hand, fingers) is left out; "legs" = thigh/calf/foot/toe faces only.
OVERLAP = os.environ.get("VOLF_OVERLAP") == "1" and weapon is not None
ov_log = []; air_log = []
if OVERLAP:
    sys.path.insert(0, os.path.join(HERE, "..", "..", "foes_tools")); import meshcheck
    _hand = lambda n: n.startswith("R_") and any(t in n for t in ("Forearm", "Hand", "Pinky", "Ring", "Mid", "Index", "Thumb"))
    OV_BODY = meshcheck.faces_by_groups(body, lambda n: not _hand(n))
    OV_LEGS = meshcheck.faces_by_groups(body, lambda n: any(t in n for t in ("Thigh", "Calf", "Foot", "Toe")))
    OV_WEAPON = [weapon] + list(weapon.children_recursive)
log = []
for i, k in enumerate(KEYS):
    wm = apply_key(k)
    for dname, yaw in DIRS.items():
        pivot.rotation_euler = (0, 0, math.radians(yaw)); upd()
        if weapon:
            S = Matrix.Diagonal((WEAPON_LEN * k["ws"],) * 3).to_4x4()
            weapon.matrix_world = arm.matrix_world @ wm @ S
            if scabbard:
                scabbard.matrix_world = arm.matrix_world @ scabbard_matrix() @ Matrix.Diagonal((WEAPON_LEN,) * 3).to_4x4()
        for P in PROPS: P["root"].matrix_world = arm.matrix_world @ pb[P["anchor"]].matrix @ P["rel"]
        upd()
        if os.environ.get("NPC_DEBUG"):
            print("DBG", dname, "Rhand", tuple(round(v,3) for v in arm.matrix_world @ pb["R_Hand"].head), "Lhand", tuple(round(v,3) for v in arm.matrix_world @ pb["L_Hand"].head), [(P["name"], tuple(round(v,3) for v in P["root"].matrix_world.translation), tuple(round(v,2) for v in P["root"].matrix_world.to_3x3().col[2]), [tuple(round(v,3) for v in c.matrix_world.translation) for c in P["root"].children][:3]) for P in PROPS])
        if MOTION == "dash" and dname == next(iter(DIRS)):   # lowest body point above the ground (world z, foot point = 0)
            dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg); me = ev.to_mesh()
            low = min((body.matrix_world @ v.co).z for v in me.vertices); ev.to_mesh_clear()
            air_log.append(f"{OUTNAME} {i} {k['name']} lowest_point_z={low:.4f}"); print("AIR", air_log[-1])
        if OVERLAP and dname == next(iter(DIRS)):
            dg = bpy.context.evaluated_depsgraph_get()
            bp, _, bd = meshcheck.check(dg, body, OV_BODY, OV_WEAPON)
            lp, _, ld = meshcheck.check(dg, body, OV_LEGS, OV_WEAPON)
            ov_log.append(f"{OUTNAME} {i} body_pairs={bp} body_min_dist={bd:.4f} leg_pairs={lp} leg_min_dist={ld:.4f}")
            print("OVERLAP", ov_log[-1])
        fn = os.path.join(OUT, f"{OUTNAME}_{dname}_{i:02d}.png")
        sc.render.filepath = fn
        if not LOGONLY: bpy.ops.render.render(write_still=True)
        if occluder and not LOGONLY:
            hidden = [body] + ([scabbard] + list(scabbard.children_recursive) if scabbard else [])
            for o in hidden: o.hide_render = True
            occluder.hide_render = False; place_headcard(dname, k); headcard.hide_render = False
            sc.render.filepath = fn[:-4] + "_swd.png"; bpy.ops.render.render(write_still=True)
            for o in hidden: o.hide_render = False
            occluder.hide_render = True; headcard.hide_render = True
        if occluder and LOGONLY: place_headcard(dname, k)
        px = []
        for b in ("L_Foot", "R_Foot", "L_ToeBase", "R_ToeBase", "Head", "HeadTop", "R_Hand", "L_Hand", "R_Upperarm", "L_Upperarm"):
            p = pb["Head"] if b == "HeadTop" else pb[b]
            c = world_to_camera_view(sc, cam, arm.matrix_world @ (p.tail if b == "HeadTop" else p.head))
            px.append(f"{b}=({c.x*RES:.0f},{(1-c.y)*RES:.0f},d{c.z:.2f})")
        if weapon:
            upd()
            for tag, ob in (("grip", weapon), ("card", headcard)):
                if ob is None: continue
                c = world_to_camera_view(sc, cam, ob.matrix_world.translation)
                px.append(f"{tag}=({c.x*RES:.0f},{(1-c.y)*RES:.0f},d{c.z:.2f})")
            pts = [o.matrix_world @ v.co for o in weapon.children_recursive if o.type == "MESH" for v in o.data.vertices]
            ax = (weapon.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized(); o0 = weapon.matrix_world.translation
            a = min(pts, key=lambda p: (p - o0).dot(ax)); b = max(pts, key=lambda p: (p - o0).dot(ax))
            for tag, w in (("pommel", a), ("tip", b)):
                c = world_to_camera_view(sc, cam, w)
                px.append(f"{tag}=({c.x*RES:.1f},{(1-c.y)*RES:.1f},d{c.z:.3f})")
        log.append(f"{OUTNAME} {dname} {i} " + " ".join(px))
open(os.path.join(OUT, "feet.txt"), "w").write("\n".join(log))
if air_log: open(os.path.join(OUT, "air.txt"), "w").write(chr(10).join(air_log) + chr(10))
if OVERLAP: open(os.path.join(OUT, "overlap.txt"), "w").write(chr(10).join(ov_log) + chr(10))
import json
json.dump([{k2: v for k2, v in k.items() if k2 in ("name", "ms", "hit", "shout")} | ({"frame": round(k["t"], 3)} if "t" in k else {}) for k in KEYS],
          open(os.path.join(OUT, "keys.json"), "w", encoding="utf-8"), ensure_ascii=False)
print("RENDER_OK", RES)



