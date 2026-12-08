# BASIC MOTIONS for the foes (art/foes_basic): same scene/camera/cel look/scale/feet as art/foes_tools/render_foe.py (copied),
# plus keysets "<motion>:<attack>" with motion = idle | walk | combat | dash (attack = punch|spear|slam|claw).
#   idle   8 keys 83 ms loop (breath)            walk  8 keys 83 ms loop, feet alternate, in place (no hip travel)
#   combat 6 keys 150 ms, key 0 = attack key 0, + breath
#   dash   5 stepped keys: attack key 0 -> crouch -> push off -> stretch -> low flight (held in game, index 4)
# Every table is one table for all four directions. FOE_KEYIDX="0,3" renders only those keys (tests).
# ---- original header:
# Renders a Tripo enemy in stepped attack key poses, 4 diagonal directions, with the heroes' camera and cel look
# (copied from lucien3d/blender/render_attack.py: 50-degree-down ortho camera, EEVEE 2-tone ShaderToRGB, solidify outline,
# same SHADE / LINE_W / LINE_RGB). Differences: the whole body is 3D (no head card, no weapon layer),
# key tables for the four enemies, and a frame factor F that grows ORTHO and RES together (same pixels per unit).
# usage: blender -b --python render_foe.py -- <model.glb> <outdir> <keys: punch|spear|claw|slam|rest>
# env: FOE_SCALE (body scale about the feet, default 1), FOE_F (frame factor, default 1), FOE_WEAPON_LEN, FOE_LOGONLY=1
import bpy, sys, os, math, json
from mathutils import Vector, Matrix, Quaternion
from bpy_extras.object_utils import world_to_camera_view

args = sys.argv[sys.argv.index("--") + 1:]
GLB, OUT, KEYSET = os.path.abspath(args[0]), os.path.abspath(args[1]), args[2]
os.makedirs(OUT, exist_ok=True)
HERE = os.environ.get("FOE_TOOLS", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "foes_tools"))
MOTION, BASE = (KEYSET.split(":") if ":" in KEYSET else (None, KEYSET))
OUTNAME = {"idle": "idle", "walk": "walk", "combat": "combat-idle", "dash": "dash", None: BASE}[MOTION]
KEYSET = BASE
F = float(os.environ.get("FOE_F", "1"))
ORTHO = 2.1 * F
RES = round(896 * F)                      # 896 px at ortho 2.1 = the heroes' pixels per unit
SCALE = float(os.environ.get("FOE_SCALE", "1"))
DIRS = {"FL": 45, "FR": 135, "BL": -45, "BR": -135}
if os.environ.get("FOE_DIRS"): DIRS = {k: float(v) for k, v in (kv.split(":") for kv in os.environ["FOE_DIRS"].split(","))}   # test views only
LOGONLY = os.environ.get("FOE_LOGONLY") == "1"

# ---------------------------------------------------------------- key tables
# Rigged: armature space forward -X, character's right +Y, up +Z (as render_attack.py).
# R/L = (direction from that shoulder, reach as a fraction of the arm), ax = weapon axis (grip -> tip/head),
# yaw deg (+ = turn left, right shoulder forward), lean deg (+ forward), drop = hip drop, step = (right foot fwd, left foot fwd).
K = lambda name, ms, R, ax, L, yaw, lean, drop, step, hit=False: dict(
    name=name, ms=ms, R=R, ax=ax, L=L, yaw=yaw, lean=lean, drop=drop, step=step, hit=hit, shout=False)
# Unrigged (echo): the whole body moves. dx forward, dz up, lean deg forward, yaw deg, sx width, sz height stretch.
E = lambda name, ms, dx, dz, lean, yaw, sx, sz, hit=False: dict(
    name=name, ms=ms, dx=dx, dz=dz, lean=lean, yaw=yaw, sx=sx, sz=sz, hit=hit, shout=False)
GUARD_R, GUARD_L = ((-0.60, 0.25, -0.75), 0.80), ((-0.60, -0.25, -0.75), 0.80)
KEYS = {
    # Runaway Sentinel: right straight punch, left foot steps in
    "punch": [
        K("전투 대기", 80,   GUARD_R, None, GUARD_L,                                         15,  2, 0.030, (0.00, 0.04)),
        K("끌어당김", 160,   ((0.50, 0.50, -0.70), 0.60), None, ((-0.80, -0.10, -0.50), 0.80), -20, -4, 0.040, (0.00, 0.04)),
        K("내딛기", 40,      ((0.10, 0.60, -0.75), 0.60), None, ((-0.80, -0.10, -0.50), 0.80),  0,  2, 0.050, (0.00, 0.10)),
        K("주먹 지르기", 100, ((-1.00, 0.00, -0.10), 1.00), None, ((0.20, -0.60, -0.75), 0.70), 30, 10, 0.060, (0.00, 0.10), hit=True),
        K("유지", 80,        ((-1.00, 0.00, -0.12), 1.00), None, ((0.20, -0.60, -0.75), 0.70), 30,  8, 0.058, (0.00, 0.10)),
        K("회복", 140,       ((-0.60, 0.25, -0.70), 0.80), None, GUARD_L,                      10,  3, 0.040, (0.00, 0.05)),
    ],
    # Bloodstone Warden: right-hand spear thrust, shield on the left forearm, left foot lunges
    "spear": [
        K("전투 대기", 60,   ((-0.70, 0.30, -0.65), 0.80), (-0.90, -0.10, -0.25), ((-0.55, -0.45, -0.55), 0.75), 20,  2, 0.020, (-0.03, 0.06)),
        K("당김", 140,       ((0.30, 0.55, -0.55), 0.65),  (-0.97, -0.05, 0.10),  ((-0.55, -0.45, -0.55), 0.75),  5, -3, 0.040, (-0.06, 0.06)),
        K("창 먼저", 40,     ((-1.00, 0.05, -0.10), 0.90), (-1.00, -0.03, -0.03), ((-0.40, -0.55, -0.60), 0.75), 25,  4, 0.030, (-0.06, 0.08)),
        K("찌르기", 100,     ((-1.00, 0.00, -0.05), 1.00), (-1.00, 0.00, -0.02),  ((0.30, -0.70, -0.60), 0.80), 35, 12, 0.070, (-0.06, 0.22), hit=True),
        K("유지", 80,        ((-1.00, 0.00, -0.07), 1.00), (-1.00, 0.00, -0.04),  ((0.30, -0.70, -0.60), 0.80), 35, 10, 0.068, (-0.06, 0.22)),
        K("회복", 120,       ((-0.80, 0.20, -0.50), 0.85), (-0.95, -0.08, -0.15), ((-0.50, -0.50, -0.55), 0.75), 25,  5, 0.040, (-0.04, 0.10)),
        K("대기로", 80,      ((-0.70, 0.30, -0.65), 0.80), (-0.90, -0.10, -0.25), ((-0.55, -0.45, -0.55), 0.75), 20,  2, 0.022, (-0.03, 0.06)),
    ],
    # Ash Bellkeeper: two-handed overhead mace slam, right foot steps
    "slam": [
        K("전투 대기", 100,  ((-0.15, 0.30, -0.94), 0.95), (-0.30, 0.20, -0.93), ((-0.10, -0.30, -0.95), 0.90),  0,  8, 0.030, (0.00, 0.00)),
        K("들어올림", 200,   ((-0.20, -0.10, 0.97), 0.90), (0.30, 0.00, 0.95),   ((-0.20, 0.15, 0.97), 0.85),    0, -10, 0.000, (0.00, 0.00)),
        K("정점", 80,        ((0.10, -0.10, 0.99), 0.90),  (0.60, 0.00, 0.80),   ((0.05, 0.15, 0.99), 0.85),     0, -14, 0.000, (0.00, 0.00)),
        K("내려찍기", 100,   ((-0.90, -0.10, -0.42), 1.00), (-0.75, 0.00, -0.66), ((-0.90, 0.10, -0.40), 0.95),  0, 25, 0.080, (0.12, 0.00), hit=True),
        K("박힘", 120,       ((-0.90, -0.10, -0.45), 1.00), (-0.72, 0.00, -0.69), ((-0.90, 0.10, -0.43), 0.95),  0, 22, 0.080, (0.12, 0.00)),
        K("뽑기", 120,       ((-0.70, 0.10, -0.60), 0.85), (-0.60, 0.10, -0.79), ((-0.60, -0.10, -0.70), 0.85),  0, 10, 0.040, (0.06, 0.00)),
        K("대기로", 100,     ((-0.15, 0.30, -0.94), 0.95), (-0.30, 0.20, -0.93), ((-0.10, -0.30, -0.95), 0.90),  0,  8, 0.030, (0.00, 0.00)),
    ],
    # Rift Echo (no rig): rise, dash, swiping body turn, drift back
    "claw": [
        E("떠 있기", 80,  0.00, 0.03,  0,   0, 1.00, 1.00),
        E("치켜듦", 160,  -0.03, 0.06, -8, -15, 0.97, 1.05),
        E("돌진", 40,     0.10, 0.03, 15,   0, 1.00, 0.98),
        E("할퀴기", 100,  0.15, 0.02, 25,  35, 1.06, 0.93, hit=True),
        E("끝", 80,       0.13, 0.02, 20,  40, 1.04, 0.95),
        E("물러남", 140,  0.04, 0.04,  5,  10, 1.00, 1.00),
    ],
    "rest": [K("A자", 0, None, None, None, 0, 0, 0, (0, 0))],
}[KEYSET]
ATK = KEYS
TAU = 2 * math.pi
def rotY(d, deg):   # turn a direction about the character's right axis; + = toward the front (-X)
    t = math.radians(deg); x, y, z = d
    return (x * math.cos(t) - z * math.sin(t), y, x * math.sin(t) + z * math.cos(t))
# map (non-combat) pose per foe, character frame. sw = share of the walk arm swing (weapon arm swings less).
MAP = {
    "punch": dict(R=((-0.10, 0.30, -0.95), 0.92), L=((-0.10, -0.30, -0.95), 0.92), ax=None, swR=1.0, swL=1.0,
                  swing=24, stride=0.10, lift=0.06, bob=0.020, wyaw=6, wlean=4, d0=0.020, breath=(0.010, 2.0)),
    "spear": dict(R=((-0.35, 0.45, -0.82), 0.85), L=((-0.45, -0.40, -0.80), 0.80), ax=(-0.80, 0.10, -0.50), swR=0.35, swL=0.6,
                  swing=22, stride=0.10, lift=0.06, bob=0.020, wyaw=6, wlean=4, d0=0.020, breath=(0.010, 2.0)),
    # boss: heavy and slow -> shorter, lower steps, deeper sink on each footfall, bigger slower-looking breath
    "slam":  dict(R=((-0.15, 0.30, -0.94), 0.95), L=((-0.10, -0.30, -0.95), 0.90), ax=(-0.30, 0.20, -0.93), swR=0.45, swL=0.8,
                  swing=14, stride=0.075, lift=0.035, bob=0.032, wyaw=4, wlean=6, d0=0.030, breath=(0.018, 3.0)),
}
# dash body numbers = the heroes' DASH_KEYS (basic_motions_fix render_attack.py): (name, ms, lean, drop, step(lead, rear), pitch, lift(lead, rear))
DASH_BODY = [("웅크림", 140, 16, 0.150, (0.10, -0.10), 8, (0.00, 0.00)),
             ("박차기", 70, 8, 0.060, (0.16, -0.16), 24, (0.07, 0.00)),
             ("뻗기", 60, 6, -0.040, (0.14, -0.26), 34, (0.12, 0.06)),
             ("날기", 100, 4, -0.060, (0.10, -0.24), 38, (0.16, 0.12))]
LEAD = {"punch": "L", "spear": "L", "slam": "R"}   # the foot that steps in the attack leads the dash
# arms per foe for crouch / push / stretch / fly: (R, ax, L, yaw)
DASH_ARMS = {
    "punch": [(((-0.40, 0.35, -0.80), 0.75), None, ((-0.55, -0.30, -0.75), 0.80), 15),
              (((0.40, 0.35, -0.80), 0.85), None, ((-0.70, -0.25, -0.60), 0.85), 10),
              (((0.65, 0.30, -0.65), 0.90), None, ((-0.80, -0.20, -0.45), 0.90), 8),
              (((0.65, 0.30, -0.65), 0.90), None, ((-0.80, -0.20, -0.45), 0.90), 8)],
    "spear": [(((-0.60, 0.35, -0.70), 0.80), (-0.92, -0.05, -0.30), ((-0.55, -0.45, -0.55), 0.75), 20),
              (((-0.30, 0.45, -0.75), 0.80), (-0.97, 0.00, -0.15), ((-0.60, -0.45, -0.55), 0.80), 18),
              (((-0.20, 0.50, -0.80), 0.80), (-1.00, 0.00, -0.05), ((-0.60, -0.45, -0.55), 0.80), 15),
              (((-0.20, 0.50, -0.80), 0.80), (-1.00, 0.00, -0.05), ((-0.60, -0.45, -0.55), 0.80), 15)],
    "slam":  [(((-0.15, 0.35, -0.92), 0.95), (-0.30, 0.25, -0.92), ((-0.10, -0.30, -0.95), 0.90), 0),
              (((0.35, 0.35, -0.85), 0.95), (0.40, 0.20, -0.89), ((-0.50, -0.30, -0.80), 0.90), 0),
              (((0.60, 0.30, -0.72), 0.95), (0.75, 0.15, -0.62), ((-0.70, -0.30, -0.60), 0.95), 0),
              (((0.60, 0.30, -0.72), 0.95), (0.75, 0.15, -0.62), ((-0.70, -0.30, -0.60), 0.95), 0)],
}
DASH_HEAVY = {"slam": (0.75, 0.6)}   # boss: pitch x0.75, foot lift x0.6 (lower, heavier charge)
def nk(base, **kw): d = dict(base); d.update(kw); d.setdefault("hit", False); d["hit"] = kw.get("hit", False); return d
if MOTION and BASE != "claw":
    M = MAP.get(BASE); k0 = ATK[0]
    if MOTION == "idle":
        KEYS = []
        for i in range(8):
            w = (1 - math.cos(TAU * i / 8)) / 2
            KEYS.append(K("대기", 83, M["R"], M["ax"], M["L"], 0, 0, M["d0"] + M["breath"][0] * w, (0.0, 0.0)) | dict(breath=M["breath"][1] * w))
    elif MOTION == "walk":
        KEYS = []
        for i in range(8):
            p = TAU * i / 8; c, s_ = math.cos(p), math.sin(p)
            A, H = M["stride"], M["lift"]
            R = (rotY(M["R"][0], -M["swing"] * M["swR"] * c), M["R"][1]); L = (rotY(M["L"][0], M["swing"] * M["swL"] * c), M["L"][1])
            ax = rotY(M["ax"], -M["swing"] * M["swR"] * c * 0.5) if M["ax"] else None
            KEYS.append(K("걷기", 83, R, ax, L, -M["wyaw"] * c, M["wlean"], M["d0"] + M["bob"] * c * c, (A * c, -A * c))
                        | dict(lift=(H * max(0.0, -s_), H * max(0.0, s_))))
    elif MOTION == "combat":
        KEYS = []
        for i in range(6):
            w = (1 - math.cos(TAU * i / 6)) / 2
            KEYS.append(dict(k0, name="전투 대기", ms=150, hit=False, drop=k0["drop"] + M["breath"][0] * 0.8 * w, breath=M["breath"][1] * w))
    elif MOTION == "dash":
        pk, lk = DASH_HEAVY.get(BASE, (1.0, 1.0))
        KEYS = [dict(k0, name="전투 대기", ms=80, hit=False)]
        for (name, ms, lean, drop, st, pitch, lift), (R, ax, L, yaw) in zip(DASH_BODY, DASH_ARMS[BASE]):
            if LEAD[BASE] == "R": step, lf = (st[0], st[1]), (lift[0] * lk, lift[1] * lk)
            else: step, lf = (st[1], st[0]), (lift[1] * lk, lift[0] * lk)
            KEYS.append(K(name, ms, R, ax, L, yaw, lean, drop, step) | dict(pitch=pitch * pk, lift=lf))
elif MOTION and BASE == "claw":
    k0 = ATK[0]
    if MOTION == "idle":    # bob up and down, cloak fixed (rigid body)
        KEYS = [E("대기", 83, 0.0, 0.03 + 0.025 * (1 - math.cos(TAU * i / 8)) / 2, 1.5 * math.sin(TAU * i / 8), 0,
                  1.0 - 0.008 * math.sin(TAU * i / 8), 1.0 + 0.012 * math.sin(TAU * i / 8)) for i in range(8)]
    elif MOTION == "walk":  # drifting: leans into the move, bob + sway, no travel
        KEYS = [E("이동", 83, 0.0, 0.045 + 0.02 * math.sin(TAU * i / 8), 10 + 2 * math.cos(TAU * i / 8), 5 * math.sin(TAU * i / 8),
                  1.0 + 0.01 * math.cos(TAU * i / 8), 1.0 - 0.015 * math.cos(TAU * i / 8)) for i in range(8)]
    elif MOTION == "combat":
        KEYS = [dict(k0, name="전투 대기", ms=150, hit=False, dz=k0["dz"] + 0.02 * (1 - math.cos(TAU * i / 6)) / 2,
                     sz=k0["sz"] * (1 + 0.012 * (1 - math.cos(TAU * i / 6)) / 2)) for i in range(6)]
    elif MOTION == "dash":
        KEYS = [dict(k0, name="전투 대기", ms=80, hit=False),
                E("웅크림", 140, 0.0, 0.00, -6, 0, 1.06, 0.92),
                E("박차기", 70, 0.0, 0.03, 18, 0, 0.97, 1.06),
                E("뻗기", 60, 0.0, 0.03, 24, 0, 0.95, 1.08),
                E("날기", 100, 0.0, 0.03, 28, 0, 0.94, 1.10)]   # leans less than 30 deg so the back views stay inside the attack box
if os.environ.get("FOE_KEYIDX"):
    _ix = [int(v) for v in os.environ["FOE_KEYIDX"].split(",")]; KEYS = [KEYS[i] for i in _ix]
WEAPON = {"spear": "Spear", "slam": "Mace"}.get(KEYSET)
WEAPON_LEN = float(os.environ.get("FOE_WEAPON_LEN", {"Spear": "1.0", "Mace": "0.5"}.get(WEAPON, "1")))
RIGGED = KEYSET != "claw"

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
if arm:
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.parent is None: bpy.data.objects.remove(o)   # stray importer icosphere
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
pivot = bpy.data.objects.new("pivot", None); bpy.context.collection.objects.link(pivot)
motion = bpy.data.objects.new("motion", None); bpy.context.collection.objects.link(motion); motion.parent = pivot
if arm:
    if arm.animation_data: arm.animation_data.action = None
    arm.parent = motion; pb = arm.pose.bones
    for p in pb: p.rotation_mode = "QUATERNION"
else:
    # unrigged Tripo mesh: put its feet (lowest point) on the ground at the origin, facing -X like the rigs
    tops = [o for o in bpy.data.objects if o.parent is None and o not in (pivot, motion)]
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    lo = min(p.z for p in pts); cx = sum(p.x for p in pts) / len(pts); cy = sum(p.y for p in pts) / len(pts)
    holder = bpy.data.objects.new("holder", None); bpy.context.collection.objects.link(holder); holder.parent = motion
    for o in tops:
        mw = o.matrix_world.copy(); o.parent = holder; o.matrix_world = Matrix.Translation((-cx, -cy, -lo)) @ mw
    holder.rotation_euler = (0, 0, math.radians(float(os.environ.get("FOE_FACE_YAW", "0"))))
# ---- FOE_BACKPROJ=<image>: Tripo baked a second face onto the back of these models. Paint the concept back view
# over the back-facing surfaces: project it from behind in the character's rest frame (forward -X, right +Y, feet z=0),
# fitted to the rest silhouette, weighted by how much the rest normal points backward. Stored per vertex, so it
# follows the pose. (FLIP is read from the env here because the posing section defines it later.)
BACKPROJ = os.environ.get("FOE_BACKPROJ")
if BACKPROJ:
    bpy.context.view_layer.update()
    Rc = Matrix.Rotation(math.pi, 3, "Z") if os.environ.get("FOE_FLIP") == "1" else Matrix.Identity(3)
    dg = bpy.context.evaluated_depsgraph_get(); rest = {}
    for o in meshes:
        ev = o.evaluated_get(dg); me = ev.to_mesh(); m3 = o.matrix_world.to_3x3()
        rest[o.name] = [(Rc @ (o.matrix_world @ v.co), (Rc @ (m3 @ v.normal)).normalized()) for v in me.vertices]
        ev.to_mesh_clear()
    allp = [p for L in rest.values() for p, n in L]
    y0, y1 = min(p.y for p in allp), max(p.y for p in allp); z0, z1 = min(p.z for p in allp), max(p.z for p in allp)
    for o in meshes:
        me = o.data; L = rest[o.name]
        if len(L) != len(me.vertices): print("BACKPROJ skip (vertex count differs)", o.name); continue
        uv = me.uv_layers.new(name="backuv")
        for lp in me.loops:
            p = L[lp.vertex_index][0]; uv.data[lp.index].uv = ((p.y - y0) / (y1 - y0), (p.z - z0) / (z1 - z0))
        at = me.attributes.new("backw", "FLOAT", "POINT")
        for i, (p, n) in enumerate(L): at.data[i].value = min(1.0, max(0.0, (n.x - 0.1) / 0.35))
    BACK_IMG = bpy.data.images.load(os.path.abspath(BACKPROJ))
    CHAR_MATS = {ms.material.name for o in meshes for ms in o.material_slots if ms.material}
pivot.scale = (SCALE,) * 3
sc = bpy.context.scene
sc.render.resolution_x = sc.render.resolution_y = RES
sc.render.film_transparent = True
sc.view_settings.view_transform = "Standard"
cam_d = bpy.data.cameras.new("cam"); cam_d.type = "ORTHO"; cam_d.ortho_scale = ORTHO
cam = bpy.data.objects.new("cam", cam_d); sc.collection.objects.link(cam); sc.camera = cam
pitch = math.radians(float(os.environ.get("FOE_PITCH", "50"))); target = Vector((0, 0, 0.5 * F))    # F grows the frame about the same ground point layout
cam.location = target + Vector((0, -math.cos(pitch) * 5 * F, math.sin(pitch) * 5 * F))
cam.rotation_euler = (math.radians(90) - pitch, 0, 0)
cam_d.clip_end = 100
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 3.0
sc.collection.objects.link(sun); sun.rotation_euler = (math.radians(40), math.radians(-25), math.radians(-30))
world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9

weapon = None
if WEAPON:
    blend = os.path.join(HERE, "spear.blend" if WEAPON == "Spear" else "mace.blend")
    with bpy.data.libraries.load(blend) as (src, dst): dst.objects = list(src.objects)
    for o in dst.objects: sc.collection.objects.link(o)
    weapon = bpy.data.objects[WEAPON]
    for m in bpy.data.materials:
        if m.use_nodes and "Principled BSDF" in m.node_tree.nodes and m.name in ("gold", "bronze"):
            m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.15

# ---------------------------------------------------------------- cel look (identical constants to render_attack.py)
SHADE, SHADE_AT, LINE_W, LINE_RGB = 0.62, 0.4, 0.006, (0.06, 0.035, 0.05)
def cel_material(m):
    nt = m.node_tree; N = nt.nodes; Lk = nt.links
    bsdf = next((n for n in N if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None: return
    col_in = bsdf.inputs["Base Color"]
    src = col_in.links[0].from_socket if col_in.links else None
    rgb = N.new("ShaderNodeRGB"); rgb.outputs[0].default_value = tuple(col_in.default_value)
    color = src or rgb.outputs[0]
    if BACKPROJ and m.name in CHAR_MATS:
        uvn = N.new("ShaderNodeUVMap"); uvn.uv_map = "backuv"
        tex = N.new("ShaderNodeTexImage"); tex.image = BACK_IMG; tex.extension = "CLIP"; Lk.new(uvn.outputs[0], tex.inputs[0])
        atn = N.new("ShaderNodeAttribute"); atn.attribute_name = "backw"
        fac = N.new("ShaderNodeMath"); fac.operation = "MULTIPLY"; Lk.new(atn.outputs["Fac"], fac.inputs[0]); Lk.new(tex.outputs["Alpha"], fac.inputs[1])
        mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; Lk.new(fac.outputs[0], mx.inputs[0]); Lk.new(color, mx.inputs[6]); Lk.new(tex.outputs["Color"], mx.inputs[7])
        color = mx.outputs[2]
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
    s = WEAPON_LEN * SCALE if (weapon and o in weapon.children_recursive) else SCALE   # same on-screen line width for everything
    sm.thickness = LINE_W / s; sm.offset = 1.0; sm.use_flip_normals = True; sm.use_rim = False
    sm.material_offset = len(o.data.materials) - 1

# ---------------------------------------------------------------- posing (as render_attack.py)
def upd(): bpy.context.view_layer.update()
def rot_about(pbone, pivot_pt, q):
    pbone.matrix = Matrix.Translation(pivot_pt) @ q.to_matrix().to_4x4() @ Matrix.Translation(-pivot_pt) @ pbone.matrix
    upd()
def set_leg(th, ca, ft, T):
    H, Kn, Fp = th.head.copy(), ca.head.copy(), ft.head.copy()
    a, b = (Kn - H).length, (Fp - Kn).length
    d = min(max((T - H).length, abs(a - b) + 1e-4), a + b - 1e-4)
    n = (Kn - H).cross(Fp - Kn)
    if n.length < 1e-6: n = Vector((0, 1, 0))
    n.normalize()
    best = None
    for k in range(-720, 721):
        ang = math.pi * k / 720
        Fm = Kn + Quaternion(n, ang) @ (Fp - Kn)
        key = (round(abs((Fm - H).length - d), 3), abs(ang))
        if best is None or key < best[0]: best = (key, ang)
    rot_about(ca, Kn, Quaternion(n, best[1]))
    rot_about(th, H, (ft.head - H).rotation_difference(T - H))
def reset_pose():
    if not arm: return
    for p in pb:
        p.rotation_quaternion = Quaternion(); p.location = (0, 0, 0); p.scale = (1, 1, 1)
    upd()
if arm:
    ARM_LEN = {s: (pb[f"{s}_Forearm"].head - pb[f"{s}_Upperarm"].head).length + (pb[f"{s}_Hand"].head - pb[f"{s}_Forearm"].head).length for s in "LR"}
    reset_pose()
    REST_FEET = {s: pb[f"{s}_Foot"].matrix.copy() for s in "LR"}
STANCE_SPREAD = 0.03
# FOE_FLIP=1: Tripo put the mesh's face on the rig's back (bellkeeper: chain and gem on the rig's +X side).
# The key table stays in the character's frame (forward -X, right +Y); it is turned 180 degrees about Z into the rig
# (rig L plays the character's right), and the whole body is turned 180 so the face looks where the heroes look.
FLIP = os.environ.get("FOE_FLIP") == "1"
R180 = Matrix.Rotation(math.pi, 3, "Z") if FLIP else Matrix.Identity(3)
def side(c): return {"R": "L", "L": "R"}[c] if FLIP else c      # character side -> rig bone side
def bend_arm_plane(cs, T):
    s = side(cs)
    up, fo, ha = pb[f"{s}_Upperarm"], pb[f"{s}_Forearm"], pb[f"{s}_Hand"]
    Ep = fo.head.copy(); axis = (Ep - up.head).cross(R180 @ Vector((1, 0, 0))).normalized()
    rot_about(fo, Ep, Quaternion(axis, math.radians(-20 if cs == "R" else 20)))
    set_leg(up, fo, ha, T)
def weapon_matrix(ax):
    h = side("R")
    G = (pb[f"{h}_Hand"].head + pb[f"{h}_Mid1"].head) / 2 if f"{h}_Mid1" in pb else pb[f"{h}_Hand"].head
    ax = (R180 @ Vector(ax)).normalized()
    ref = Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))
    x = ref.cross(ax).normalized(); y = ax.cross(x)
    m = Matrix((x, y, ax)).transposed().to_4x4(); m.translation = G
    return m
def apply_key(k):
    motion.location = (0, 0, 0); motion.rotation_euler = (0, 0, 0); motion.scale = (1, 1, 1)
    if not RIGGED:   # whole-body motion: forward is -X
        motion.location = (-k["dx"], 0, k["dz"])
        motion.rotation_euler = (0, -math.radians(k["lean"]), math.radians(k["yaw"]))
        motion.scale = (k["sx"], k["sx"], k["sz"]); upd(); return None
    reset_pose()
    if k["R"] is None: return weapon_matrix((0, 0, 1)) if weapon else None
    rstep, lstep = k["step"]
    fwd = R180 @ Vector((-1, 0, 0)); rgt = R180 @ Vector((0, 1, 0))
    hp = pb["Hip"]; m = hp.matrix.copy()
    m.translation.z -= k["drop"]; m.translation += fwd * (rstep + lstep) * 0.4
    hp.matrix = m; upd()
    if k.get("pitch"):    # dash: whole body tips forward about the hip (legs re-aimed by the IK below), as the heroes' dash
        rot_about(hp, hp.head.copy(), Quaternion(R180 @ Vector((0, 1, 0)), -math.radians(k["pitch"])))
    sp = pb["Spine01"]
    rot_about(sp, sp.head.copy(), Quaternion(Vector((0, 0, 1)), math.radians(k["yaw"])) @ Quaternion(R180 @ Vector((0, 1, 0)), -math.radians(k["lean"])))
    if k.get("breath"):   # breath: chest dips forward a little (Spine02); arms follow through the IK below
        s2 = pb["Spine02"]; rot_about(s2, s2.head.copy(), Quaternion(R180 @ Vector((0, 1, 0)), -math.radians(k["breath"])))
    lift = dict(zip("RL", k.get("lift", (0, 0))))
    for cs, st, out_ in (("R", rstep, 1), ("L", lstep, -1)):
        s = side(cs)
        fm = REST_FEET[s].copy(); fm.translation += fwd * st + rgt * out_ * STANCE_SPREAD; fm.translation.z += lift[cs]
        set_leg(pb[f"{s}_Thigh"], pb[f"{s}_Calf"], pb[f"{s}_Foot"], fm.translation.copy())
        if lift[cs] <= 0: pb[f"{s}_Foot"].matrix = fm   # planted foot flat; a lifted foot keeps the leg's angle
        upd()
    for cs in "RL":
        d, reach = k[cs]
        S = pb[f"{side(cs)}_Upperarm"].head.copy()
        bend_arm_plane(cs, S + (R180 @ Vector(d)).normalized() * ARM_LEN[side(cs)] * reach)
    return weapon_matrix(k["ax"]) if weapon else None

# ---------------------------------------------------------------- render
log = []
for i, k in enumerate(KEYS):
    wm = apply_key(k)
    for dname, yaw in DIRS.items():
        pivot.rotation_euler = (0, 0, math.radians(yaw + (180 if FLIP else 0))); upd()
        if weapon:
            weapon.matrix_world = arm.matrix_world @ wm @ Matrix.Diagonal((WEAPON_LEN,) * 3).to_4x4()
        upd()
        fn = os.path.join(OUT, f"{OUTNAME}_{dname}_{i:02d}.png")
        sc.render.filepath = fn
        if not LOGONLY: bpy.ops.render.render(write_still=True)
        g = world_to_camera_view(sc, cam, Vector((0, 0, 0)))
        log.append(f"{OUTNAME} {dname} {i} ground=({g.x*RES:.0f},{(1-g.y)*RES:.0f})")
open(os.path.join(OUT, "feet.txt"), "w").write("\n".join(log))
json.dump([{k2: v for k2, v in k.items() if k2 in ("name", "ms", "hit", "shout")} for k in KEYS],
          open(os.path.join(OUT, "keys.json"), "w", encoding="utf-8"), ensure_ascii=False)
print("RENDER_OK", RES)
