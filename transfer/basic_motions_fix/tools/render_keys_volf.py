# Renders the Tripo-animated Volf at 4 diagonal directions from a 50-degree-down ortho camera.
# usage: blender -b --python render_check.py -- <glb> <outdir> <mode: color|check> <action:nframes[:start:end]> ...
import bpy, sys, os, math
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
GLB, OUT, MODE = args[0], args[1], args[2]
JOBS = []
for a in args[3:]:
    p = a.split(":")
    JOBS.append((p[0], int(p[1]), float(p[2]) if len(p) > 2 else None, float(p[3]) if len(p) > 3 else None))
os.makedirs(OUT, exist_ok=True)
ORTHO = float(os.environ.get("VOLF_ORTHO", "1.6"))
RES = round(256 / 1.2 * ORTHO)  # keep the same pixels per unit as the first 256px tests
RESK = float(os.environ.get("VOLF_RESK", "1"))   # supersample: more pixels per unit for the game atlas
RES = round(RES * RESK)
DIRS = eval(os.environ["VOLF_DIRS"]) if "VOLF_DIRS" in os.environ else {"FL": 45, "FR": 135, "BL": -45, "BR": -135}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
for o in list(bpy.data.objects):
    if o.type == "MESH" and o.parent is None:
        bpy.data.objects.remove(o)  # stray importer icosphere
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
body = next(o for o in bpy.data.objects if o.type == "MESH")
# ---- VOLF_BACKPROJ=<concept back cut-out>: repaint the second face Tripo baked on the back (art/foes_tools/backproj.py)
BP = None
if os.environ.get("VOLF_BACKPROJ"):
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "foes_tools")); import backproj
    BP = backproj.prepare(arm, [body], os.path.abspath(os.environ["VOLF_BACKPROJ"]))

NOHEAD = os.environ.get("VOLF_NOHEAD", "0") == "1"   # drop the 3D head; a drawn head is pasted on in 2D later
if NOHEAD:
    import bmesh
    gi = body.vertex_groups["Head"].index
    me = body.data
    headv = set()
    for v in me.vertices:
        if v.groups and max(v.groups, key=lambda g: g.weight).group == gi: headv.add(v.index)
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    kill = [f for f in bm.faces if sum(v.index in headv for v in f.verts) * 2 > len(f.verts)]
    bmesh.ops.delete(bm, geom=kill, context="FACES"); bm.to_mesh(me); bm.free()

occluder = headcard = None
HEADS_DIR = os.environ.get("VOLF_HEADS", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "heads"))
HEAD_SCALE, HEAD_ANCHOR_V = 0.26 * float(os.environ.get("VOLF_RESK", "1")), 0.80   # must match paste_keys.py scale
SHOUT_FRAMES = {"chop": range(3, 7), "slash": (3, 4, 5)}
head_mats = {}
if NOHEAD:
    # sword-layer pass blockers: the headless body, plus a camera-facing card cut to the drawn head's outline
    hm = bpy.data.materials.new("holdout"); hm.use_nodes = True
    hn = hm.node_tree.nodes; hn.clear()
    ho = hn.new("ShaderNodeHoldout"); oo = hn.new("ShaderNodeOutputMaterial")
    hm.node_tree.links.new(ho.outputs[0], oo.inputs[0])
    occluder = body.copy(); occluder.data = body.data.copy(); occluder.name = "occluder"
    bpy.context.collection.objects.link(occluder)
    occluder.data.materials.clear(); occluder.data.materials.append(hm)
    for poly in occluder.data.polygons: poly.material_index = 0
    # forearms/hands show as a flat key colour in the sword layer, so paste_heads can lift the real
    # (base render) hand pixels over the drawn head together with the sword they hold
    km = bpy.data.materials.new("handkey"); km.use_nodes = True
    kn = km.node_tree.nodes; kn.clear()
    ke = kn.new("ShaderNodeEmission"); ke.inputs[0].default_value = (1, 0, 1, 1); ko = kn.new("ShaderNodeOutputMaterial")
    km.node_tree.links.new(ke.outputs[0], ko.inputs[0])
    occluder.data.materials.append(km)
    HANDG = {g.index for g in occluder.vertex_groups
             if g.name[:2] in ("L_", "R_") and any(t in g.name for t in ("Forearm", "Elbow", "Hand", "Pinky", "Ring", "Mid", "Index", "Thumb"))}
    hv = {v.index for v in occluder.data.vertices if v.groups and max(v.groups, key=lambda g: g.weight).group in HANDG}
    for poly in occluder.data.polygons:
        if sum(i in hv for i in poly.vertices) * 2 > len(poly.vertices): poly.material_index = 1
    occluder.hide_render = True
    bpy.ops.mesh.primitive_plane_add(size=1); headcard = bpy.context.object; headcard.name = "headcard"
    headcard.hide_render = True
    for f in os.listdir(HEADS_DIR):
        if not f.startswith("head_"): continue
        img = bpy.data.images.load(os.path.join(HEADS_DIR, f))
        m = bpy.data.materials.new(f); m.use_nodes = True
        N = m.node_tree.nodes; N.clear(); Lk = m.node_tree.links
        tx = N.new("ShaderNodeTexImage"); tx.image = img
        if hasattr(m, "surface_render_method"): m.surface_render_method = "DITHERED"   # write depth so it hides what is behind
        if hasattr(m, "blend_method"):
            try: m.blend_method = "CLIP"
            except Exception: pass
        tr = N.new("ShaderNodeBsdfTransparent"); hd = N.new("ShaderNodeHoldout"); mx = N.new("ShaderNodeMixShader")
        out = N.new("ShaderNodeOutputMaterial")
        Lk.new(tx.outputs["Alpha"], mx.inputs[0]); Lk.new(tr.outputs[0], mx.inputs[1])
        if os.environ.get("VOLF_CARD_DEBUG"):
            em = N.new("ShaderNodeEmission"); em.inputs[0].default_value = (1, 0, 0, 1); Lk.new(em.outputs[0], mx.inputs[2])
        else:
            Lk.new(hd.outputs[0], mx.inputs[2])
        Lk.new(mx.outputs[0], out.inputs[0])
        _, d, e = f[:-4].split("_")
        head_mats[(d, e)] = (m, img.size[0], img.size[1])

def place_headcard(action_name, dname, i):
    m, w, h = head_mats[(dname, "shout" if i in SHOUT_FRAMES.get(action_name, ()) else "neutral")]
    headcard.data.materials.clear(); headcard.data.materials.append(m)
    upw = RES / ORTHO                       # pixels per world unit
    W, H = w * HEAD_SCALE / upw, h * HEAD_SCALE / upw
    cm = cam.matrix_world.to_3x3(); right, up = cm.col[0], cm.col[1]
    neck = arm.matrix_world @ arm.pose.bones["Head"].head
    headcard.matrix_world = Matrix.Translation(neck + up * (H * (HEAD_ANCHOR_V - 0.5))) @ cm.to_4x4() @ Matrix.Diagonal((W, H, 1, 1))

pivot = bpy.data.objects.new("pivot", None); bpy.context.collection.objects.link(pivot)
arm.parent = pivot

sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = 16
sc.cycles.use_denoising = False
sc.render.resolution_x = sc.render.resolution_y = RES
sc.render.film_transparent = True
sc.view_settings.view_transform = "Standard"

if MODE == "check":
    cols = {"L_leg": (0.1, 0.35, 1.0), "R_leg": (1.0, 0.45, 0.05), "L_arm": (0.1, 0.85, 0.2), "other": (0.6, 0.6, 0.6)}
    mats = {}
    for k, c in cols.items():
        m = bpy.data.materials.new(k); m.use_nodes = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*c, 1)
        mats[k] = m
    me = body.data; me.materials.clear()
    for k in cols: me.materials.append(mats[k])
    names = {g.index: g.name for g in body.vertex_groups}
    def part(n):
        leg = any(s in n for s in ("Thigh", "Calf", "Foot", "Toe", "Knee"))
        arm_ = any(s in n for s in ("Upperarm", "Forearm", "Hand", "Elbow", "Pinky", "Ring", "Mid", "Index", "Thumb"))
        if leg: return "L_leg" if n.startswith("L_") else "R_leg"
        if arm_ and n.startswith("L_"): return "L_arm"
        return "other"
    vpart = []
    for v in me.vertices:
        best = max(v.groups, key=lambda g: g.weight, default=None)
        vpart.append(part(names[best.group]) if best else "other")
    order = list(cols)
    for p in me.polygons:
        votes = [vpart[i] for i in p.vertices]
        p.material_index = order.index(max(set(votes), key=votes.count))

# camera: orthographic, looking 50 degrees down, from -Y
cam_d = bpy.data.cameras.new("cam"); cam_d.type = "ORTHO"; cam_d.ortho_scale = ORTHO
cam = bpy.data.objects.new("cam", cam_d); sc.collection.objects.link(cam); sc.camera = cam
pitch = math.radians(50)
dist = 5
target = Vector((0, 0, 0.5))
cam.location = target + Vector((0, -math.cos(pitch) * dist, math.sin(pitch) * dist))
cam.rotation_euler = (math.radians(90) - pitch, 0, 0)

sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 3.0
s = bpy.data.objects.new("sun", sun); sc.collection.objects.link(s)
s.rotation_euler = (math.radians(40), math.radians(-25), math.radians(-30))
world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9

foot_log = []
# ---- greatsword: on the back for map moves, in both hands for combat ----
SWORD = os.environ.get("VOLF_SWORD", "1") == "1"
SWORD_SCALE = float(os.environ.get("VOLF_SWORD_SCALE", "0.7"))
COMBAT_TILT = math.radians(float(os.environ.get("VOLF_COMBAT_TILT", "35")))  # ready stance: blade angle above horizontal
LOGONLY = os.environ.get("VOLF_LOGONLY") == "1"
BLADE_WIDE = float(os.environ.get("VOLF_BLADE_WIDE", "1.5"))  # greatsword: widen the blade flat
SWORD_PIVOT_DROP = float(os.environ.get("VOLF_SWORD_PIVOT", "0.22"))  # lower pivot = blade held more upright
HAND_GAP = 0.035                                              # each hand's offset from the grip centre
HELD = ("chop", "combat", "slash", "dash", "dashrun")
sword = scabbard = None
if SWORD:
    with bpy.data.libraries.load(os.environ.get("VOLF_SWORD_BLEND", os.path.join(os.path.dirname(os.path.abspath(__file__)), "sword.blend"))) as (src, dst):
        dst.objects = list(src.objects)
    for o in dst.objects:
        sc.collection.objects.link(o)
    sword, scabbard = bpy.data.objects["Greatsword"], bpy.data.objects["Scabbard"]
    for o in (sword, scabbard): o.scale = (SWORD_SCALE,) * 3
    for m in bpy.data.materials:   # no environment to reflect: keep metals readable
        if m.name in ("steel", "fuller", "gold") and m.use_nodes:
            m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.15
sword_mats = {}

# ---- cel look: 2-tone shading + inverted-hull outline (EEVEE) ----
SHADE = float(os.environ.get("VOLF_SHADE", "0.62"))      # shadow tone multiplier
SHADE_AT = float(os.environ.get("VOLF_SHADE_AT", "0.4"))  # light level where shadow starts
LINE_W = float(os.environ.get("VOLF_LINE", "0.006"))      # outline thickness (armature units)
LINE_RGB = (0.06, 0.035, 0.05)

def cel_material(m):
    nt = m.node_tree; N = nt.nodes; Lk = nt.links
    bsdf = next((n for n in N if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None: return
    col_in = bsdf.inputs["Base Color"]
    src = col_in.links[0].from_socket if col_in.links else None
    rgb = N.new("ShaderNodeRGB"); rgb.outputs[0].default_value = tuple(col_in.default_value)
    color = src or rgb.outputs[0]
    if BP: color = backproj.inject(BP, m, N, Lk, color)
    dif = N.new("ShaderNodeBsdfDiffuse")
    s2r = N.new("ShaderNodeShaderToRGB"); Lk.new(dif.outputs[0], s2r.inputs[0])
    ramp = N.new("ShaderNodeValToRGB"); ramp.color_ramp.interpolation = "CONSTANT"
    e0, e1 = ramp.color_ramp.elements
    e0.position, e0.color = 0.0, (SHADE, SHADE, SHADE, 1)
    e1.position, e1.color = SHADE_AT, (1, 1, 1, 1)
    Lk.new(s2r.outputs[0], ramp.inputs[0])
    mul = N.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"
    mul.inputs[0].default_value = 1.0
    Lk.new(color, mul.inputs[6]); Lk.new(ramp.outputs[0], mul.inputs[7])
    em = N.new("ShaderNodeEmission"); Lk.new(mul.outputs[2], em.inputs[0])
    out = next(n for n in N if n.type == "OUTPUT_MATERIAL")
    alpha = bsdf.inputs["Alpha"]
    if alpha.links:   # keep cut-out alpha (hair cards etc.)
        tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader")
        Lk.new(alpha.links[0].from_socket, mx.inputs[0]); Lk.new(tr.outputs[0], mx.inputs[1]); Lk.new(em.outputs[0], mx.inputs[2])
        Lk.new(mx.outputs[0], out.inputs[0])
    else:
        Lk.new(em.outputs[0], out.inputs[0])

def outline_material():
    m = bpy.data.materials.new("outline"); m.use_nodes = True
    N = m.node_tree.nodes; N.clear()
    em = N.new("ShaderNodeEmission"); em.inputs[0].default_value = (*LINE_RGB, 1)
    out = N.new("ShaderNodeOutputMaterial"); m.node_tree.links.new(em.outputs[0], out.inputs[0])
    m.use_backface_culling = True
    return m

if MODE == "cel":
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE_NEXT"
    for m in list(bpy.data.materials):
        if m.use_nodes: cel_material(m)
    ol = outline_material()
    for o in bpy.data.objects:
        if o.type != "MESH" or o.name in ("occluder", "headcard"): continue
        o.data.materials.append(ol)
        sm = o.modifiers.new("outline", "SOLIDIFY")
        sm.thickness = LINE_W / max(o.matrix_world.to_scale()[0], 1e-6) * (1.0 if o == body else 1.0 / SWORD_SCALE * SWORD_SCALE)
        sm.offset = 1.0; sm.use_flip_normals = True; sm.use_rim = False
        sm.material_offset = len(o.data.materials) - 1

BACK_OFF = eval(os.environ.get("VOLF_BACK_OFF", "(0.11, 0.04, -0.03)"))
BACK_DIR = eval(os.environ.get("VOLF_BACK_DIR", "(0.0, -0.65, -0.76)"))

# ---- strapped greatsword (map idle/walk): VOLF_BACK_BONE=Spine02 makes the back sword ride on that bone (turns and leans
# with the chest) at the place back_matrix_fixed() gives in the rest pose; VOLF_BACK_SWING=<deg per unit> swings it about the
# strap point at its upper end (the sheath mouth by the right shoulder) in the plane of the back, driven by the stride
# (left foot - right foot, forward/back): the lower end moves away from the hand that swings back. VOLF_BACK_TILT=<deg per unit>
# likewise lets the lower end come off the back (about the across-the-blade axis). Angles are clamped to VOLF_BACK_MAX deg.
BACK_BONE = os.environ.get("VOLF_BACK_BONE")
BACK_SWING = float(os.environ.get("VOLF_BACK_SWING", "0"))
BACK_TILT = float(os.environ.get("VOLF_BACK_TILT", "0"))
BACK_MAX = float(os.environ.get("VOLF_BACK_MAX", "12"))
BACK_TILT0 = float(os.environ.get("VOLF_BACK_TILT0", "0"))   # constant lean of the lower end (deg, + toward the back)
BACK_REL = None
back_log = {}

def back_matrix():
    if BACK_BONE is None or BACK_REL is None: return back_matrix_fixed()
    pb = arm.pose.bones
    m = pb[BACK_BONE].matrix @ BACK_REL
    stride = (pb["L_Foot"].head - pb["R_Foot"].head).x       # + = left foot behind the right (forward is -X)
    a = max(-BACK_MAX, min(BACK_MAX, BACK_SWING * stride)); t = BACK_TILT0 + max(-BACK_MAX, min(BACK_MAX, BACK_TILT * abs(stride)))
    back_log["last"] = (stride, a, t)
    if a or t:
        R3 = m.to_3x3()
        q = Quaternion(R3.col[1].normalized(), math.radians(a)) @ Quaternion(R3.col[0].normalized(), math.radians(t))
        P = m.translation.copy()
        m = Matrix.Translation(P) @ q.to_matrix().to_4x4() @ Matrix.Translation(-P) @ m
    return m

def back_matrix_fixed():
    """sword/scabbard on the back: pommel above the right shoulder, tip below the left hip (armature space)"""
    pb = arm.pose.bones
    c = (pb["Spine01"].head + pb["Spine02"].head) / 2 + Vector(BACK_OFF)   # behind the back (+X is back, +Y is his right)
    d = Vector(BACK_DIR).normalized()                                       # blade direction: down to his left (-Y)
    x = Vector((1, 0, 0)).cross(d).normalized()                                      # blade flat lies on the back
    y = d.cross(x)
    m = Matrix((x, y, d)).transposed().to_4x4()
    m.translation = c - d * 0.33 * SWORD_SCALE
    return m

def grip_hands(drop=None, tilt=None, mix=1.0):
    """re-pose both arms so the hands share the grip; returns the sword matrix (armature space)"""
    pb = arm.pose.bones
    G = (pb["L_Hand"].head + pb["R_Hand"].head) / 2
    S = (pb["L_Upperarm"].head + pb["R_Upperarm"].head) / 2
    ax = G - (S - Vector((0, 0, SWORD_PIVOT_DROP if drop is None else drop)))
    if tilt is not None:   # fixed angle above horizontal, pointing where the hands are
        h = Vector(((G - S).x, (G - S).y, 0)).normalized()
        ta = h * math.cos(tilt) + Vector((0, 0, math.sin(tilt)))
        ax = ta.lerp(ax.normalized(), mix)   # blade continues the line from a pivot at the belly through the hands
    ax.normalize()
    for side, k in (("R", 1), ("L", -1)):
        set_leg(pb[f"{side}_Upperarm"], pb[f"{side}_Forearm"], pb[f"{side}_Hand"], G + ax * HAND_GAP * k)
    x = Vector((0, 1, 0)).cross(ax).normalized()
    y = ax.cross(x)
    m = Matrix((x, y, ax)).transposed().to_4x4(); m.translation = G
    return m
FIX_CHOP = os.environ.get("VOLF_FIX_CHOP", "1") == "1"
SPINE_KEEP = 0.5      # keep this fraction of the spine bend/twist
STAGGER_KEEP = float(os.environ.get("VOLF_STAGGER", "0.4"))  # keep this fraction of the front/back foot offset
SPREAD = float(os.environ.get("VOLF_SPREAD", "0.10"))  # push each foot outward (armature units)
from mathutils import Matrix, Quaternion

def fix_chop_pose():
    pb = arm.pose.bones
    for b in ("Waist", "Spine01", "Spine02"):
        p = pb[b]
        if p.rotation_mode == "QUATERNION":
            p.rotation_quaternion = Quaternion().slerp(p.rotation_quaternion, SPINE_KEEP)
        else:
            e = p.rotation_euler; p.rotation_euler = (e.x * SPINE_KEEP, e.y * SPINE_KEEP, e.z * SPINE_KEEP)
    bpy.context.view_layer.update()
    feet = {s: pb[f"{s}_Foot"].matrix.copy() for s in ("L", "R")}
    hm = (pb["L_Thigh"].head + pb["R_Thigh"].head) / 2
    for s, out in (("L", -1), ("R", 1)):   # character left is -Y, forward is -X (armature space)
        th, ca, ft = pb[f"{s}_Thigh"], pb[f"{s}_Calf"], pb[f"{s}_Foot"]
        F = ft.head.copy()
        T = Vector((hm.x + (F.x - hm.x) * STAGGER_KEEP, F.y + out * SPREAD, F.z))
        set_leg(th, ca, ft, T)
        m = feet[s].copy(); m.translation = ft.matrix.translation  # keep foot flat
        ft.matrix = m
        bpy.context.view_layer.update()

def rot_about(pbone, pivot, q):
    pbone.matrix = Matrix.Translation(pivot) @ q.to_matrix().to_4x4() @ Matrix.Translation(-pivot) @ pbone.matrix
    bpy.context.view_layer.update()

def set_leg(th, ca, ft, T):
    """analytic two-bone IK: bend knee so hip-foot distance fits, then swing thigh to T"""
    H, K, F = th.head.copy(), ca.head.copy(), ft.head.copy()
    a, b = (K - H).length, (F - K).length
    d = min(max((T - H).length, abs(a - b) + 1e-4), a + b - 1e-4)
    n = (K - H).cross(F - K)
    if n.length < 1e-6: n = Vector((0, 1, 0))
    n.normalize()
    best = None
    for k in range(-720, 721):   # smallest knee rotation that gives the needed hip-foot distance
        ang = math.pi * k / 720
        Fm = K + Quaternion(n, ang) @ (F - K)
        err = abs((Fm - H).length - d)
        key = (round(err, 3), abs(ang))
        if best is None or key < best[0]: best = (key, ang)
    rot_about(ca, K, Quaternion(n, best[1]))
    F2 = ft.head.copy()
    rot_about(th, H, (F2 - H).rotation_difference(T - H))
    if os.environ.get("VOLF_DBG"): print("dbg", th.name, tuple(round(x,3) for x in T), tuple(round(x,3) for x in ft.head), round(a,3), round(b,3), round(d,3))

FIX_BONES = ("Waist", "Spine01", "Spine02", "L_Thigh", "R_Thigh", "L_Calf", "R_Calf", "L_Foot", "R_Foot",
             "L_Upperarm", "R_Upperarm", "L_Forearm", "R_Forearm", "L_Hand", "R_Hand")

def baked_fixed_action(src, frames):
    """copy of src with the chop fix keyed at the given integer frames (render re-evaluates animation)"""
    vals = {}
    arm.animation_data.action = src
    for f in frames:
        sc.frame_set(f); fix_chop_pose()
        if SWORD:  # start from the combat-idle blade angle, then follow the swing
            sword_mats[("chop", f)] = grip_hands(tilt=COMBAT_TILT, mix=min(1.0, max(0.0, (f - COMBAT_FRAME) / 25)))
        vals[f] = {b: (arm.pose.bones[b].rotation_quaternion.copy(), arm.pose.bones[b].location.copy()) for b in FIX_BONES}
    dst = src.copy(); dst.name = src.name + "_fixed"
    arm.animation_data.action = dst
    for f in frames:
        for b, (q, l) in vals[f].items():
            p = arm.pose.bones[b]; p.rotation_quaternion = q; p.location = l
            p.keyframe_insert("rotation_quaternion", frame=f); p.keyframe_insert("location", frame=f)
    return dst

COMBAT_FRAME = int(os.environ.get("VOLF_COMBAT_FRAME", "20"))  # chop frame used as the ready stance
BREATH_DROP = float(os.environ.get("VOLF_BREATH_DROP", "0.012"))  # hip dip at the bottom of a breath
BREATH_BEND = math.radians(float(os.environ.get("VOLF_BREATH_BEND", "4")))

def combat_idle_action(n):
    """looping combat idle: the fixed chop ready stance plus a breathing dip, feet kept planted"""
    pb = arm.pose.bones
    arm.animation_data.action = bpy.data.actions["chop"]
    sc.frame_set(COMBAT_FRAME); fix_chop_pose()
    base = {b.name: (b.rotation_quaternion.copy(), b.location.copy()) for b in pb}
    feet = {s: pb[f"{s}_Foot"].matrix.copy() for s in ("L", "R")}
    dst = bpy.data.actions.new("combat")
    out = {}
    for i in range(n):
        w = (1 - math.cos(2 * math.pi * i / n)) / 2   # 0 -> 1 -> 0
        for name, (q, l) in base.items():
            pb[name].rotation_quaternion = q; pb[name].location = l
        bpy.context.view_layer.update()
        hp = pb["Hip"]; m = hp.matrix.copy(); m.translation.z -= BREATH_DROP * w; hp.matrix = m
        bpy.context.view_layer.update()
        sp = pb["Spine02"]
        rot_about(sp, sp.head.copy(), Quaternion(Vector((0, 1, 0)), -BREATH_BEND * w))
        for s in ("L", "R"):
            set_leg(pb[f"{s}_Thigh"], pb[f"{s}_Calf"], pb[f"{s}_Foot"], feet[s].translation.copy())
            ft = pb[f"{s}_Foot"]; ft.matrix = feet[s].copy(); bpy.context.view_layer.update()
        if SWORD: sword_mats[("combat", i)] = grip_hands(tilt=COMBAT_TILT)
        out[i] = {b.name: (b.rotation_quaternion.copy(), b.location.copy()) for b in pb}
    arm.animation_data.action = dst
    for i, vals in out.items():
        for name, (q, l) in vals.items():
            p = pb[name]; p.rotation_quaternion = q; p.location = l
            p.keyframe_insert("rotation_quaternion", frame=i); p.keyframe_insert("location", frame=i)
    return dst

# Diagonal slash: raise the blade high over the RIGHT shoulder, then cut down at 45 degrees toward the LEFT leg.
# Armature space: forward -X, character right +Y, up +Z. Offsets are from the shoulder midpoint.
# (grip offset or None = ready grip, blade direction or None = ready tilt, spine yaw deg (+ = turn left), lean deg (+ = forward), hip drop)
# 8 key poses from the motion design doc (stepped, held per ms in game data; no in-betweens).
# (grip offset or None = ready grip, blade direction or None = ready tilt, spine yaw deg (+ = turn left), lean deg (+ = forward), hip drop,
#  front(left)-foot step forward, sword scale multiplier)
SLASH_KEYS = [
    (None,                  None,                  0,   0,  0.000, 0.00, 1.00),  # 1  80ms ready (= combat idle)
    ((0.01, 0.20, 0.15),    (0.14, 0.48, 0.87),  -24,  -6,  0.030, 0.00, 1.00),  # 2 200ms anticipation: up over the right shoulder, torso turned right, knees bent
    ((0.08, 0.25, 0.21),    (0.55, 0.38, 0.75),  -36, -10,  0.020, 0.00, 1.00),  # 3 100ms apex: tip behind the back on the cut diagonal
    ((-0.12, 0.17, -0.02),  (-0.50, 0.62, 0.60),   4,   6,  0.010, 0.04, 1.05),  # 4  40ms swing: blade on the 45 deg line, front foot stepping
    ((-0.24, -0.07, -0.17), (-0.55, -0.48, -0.68), 32,  16,  0.045, 0.08, 1.12),  # 5 130ms impact: past the left leg, torso fully turned, blade +12%
    ((-0.21, -0.12, -0.22), (-0.38, -0.58, -0.72), 36,  19,  0.050, 0.08, 1.05),  # 6 120ms follow-through, lower
    ((-0.14, -0.01, -0.09), (-0.80, -0.20, -0.25), 14,   7,  0.020, 0.04, 1.00),  # 7 150ms recover
    (None,                  None,                 -5,  -2,  0.000, 0.00, 1.00),  # 8 100ms overshoot back past ready
]
SLASH_SHOUT = (3, 4, 5)
SLASH_MS = [80, 200, 100, 40, 130, 120, 150, 100]
SLASH_SSCALE = {}

def slash_action():
    pb = arm.pose.bones
    arm.animation_data.action = bpy.data.actions["chop"]
    sc.frame_set(COMBAT_FRAME); fix_chop_pose()
    base = {b.name: (b.rotation_quaternion.copy(), b.location.copy()) for b in pb}
    feet = {s: pb[f"{s}_Foot"].matrix.copy() for s in ("L", "R")}
    dst = bpy.data.actions.new("slash")
    out = {}
    for i, (gofs, axv, yaw, lean, drop, step, sscale) in enumerate(SLASH_KEYS):
        SLASH_SSCALE[i] = sscale
        for name, (q, l) in base.items():
            pb[name].rotation_quaternion = q; pb[name].location = l
        bpy.context.view_layer.update()
        if drop or step:   # body follows the stepping foot by 40%
            hp = pb["Hip"]; m = hp.matrix.copy(); m.translation.z -= drop; m.translation.x -= step * 0.4; hp.matrix = m
            bpy.context.view_layer.update()
        sp = pb["Spine01"]
        rot_about(sp, sp.head.copy(), Quaternion(Vector((0, 0, 1)), math.radians(yaw)) @ Quaternion(Vector((0, 1, 0)), -math.radians(lean)))
        for side in ("L", "R"):
            fm = feet[side].copy()
            if side == "L": fm.translation.x -= step   # left foot is the front foot; forward is -X
            set_leg(pb[f"{side}_Thigh"], pb[f"{side}_Calf"], pb[f"{side}_Foot"], fm.translation.copy())
            ft = pb[f"{side}_Foot"]; ft.matrix = fm; bpy.context.view_layer.update()
        if gofs is None:
            sm = grip_hands(tilt=COMBAT_TILT)
        else:
            S = (pb["L_Upperarm"].head + pb["R_Upperarm"].head) / 2
            ax = Vector(axv).normalized()
            G = S + Vector(gofs)
            # right hand (near the guard) leads; the grip follows wherever it actually reaches, so the sword never floats
            set_leg(pb["R_Upperarm"], pb["R_Forearm"], pb["R_Hand"], G + ax * HAND_GAP)
            G = pb["R_Hand"].head - ax * HAND_GAP
            set_leg(pb["L_Upperarm"], pb["L_Forearm"], pb["L_Hand"], G - ax * HAND_GAP)
            x = Vector((0, 1, 0)).cross(ax).normalized(); y = ax.cross(x)
            sm = Matrix((x, y, ax)).transposed().to_4x4(); sm.translation = G
        sword_mats[("slash", i)] = sm
        out[i] = {b.name: (b.rotation_quaternion.copy(), b.location.copy()) for b in pb}
    arm.animation_data.action = dst
    for i, vals in out.items():
        for name, (q, l) in vals.items():
            p = pb[name]; p.rotation_quaternion = q; p.location = l
            p.keyframe_insert("rotation_quaternion", frame=i); p.keyframe_insert("location", frame=i)
    return dst

# ---- combat dash: stepped key poses, in place (no Tripo clip). Same body numbers as lucien3d/blender/render_attack.py DASH_KEYS:
# combat idle (= slash key 1) -> crouch -> rear (right) foot pushes off -> stretched low flight, held in game until contact;
# landing = slash key 1. Volf's front foot is the LEFT one. Body values are deltas on the ready stance like SLASH_KEYS.
# (name, ms, grip offset from the shoulder midpoint or None = ready grip, blade direction or None, left hand (dir, reach) or None = on the grip,
#  yaw, lean, pitch (whole-body tilt about the hip, deg), hip drop, front(L) foot (forward, lift), rear(R) foot (forward, lift), shout)
DASH_KEYS = [
    ("전투 대기", 80,  None,                 None,                 None,                          0,  0,  0,  0.000, (0.00, 0.00), (0.00, 0.00), False),
    ("웅크림", 140,    (0.02, 0.20, -0.16),  (0.35, 0.50, -0.79),  None,                          -8, 16,  8,  0.150, (0.02, 0.00), (-0.04, 0.00), False),
    ("박차기", 70,     (0.06, 0.24, -0.22),  (0.72, 0.32, -0.62),  ((-0.80, -0.35, -0.25), 0.95), -4,  8, 24,  0.060, (0.10, 0.07), (-0.12, 0.00), True),
    ("뻗기", 60,       (0.12, 0.25, -0.22),  (0.85, 0.25, -0.46),  ((-0.92, -0.30, -0.10), 1.00),  0,  6, 34, -0.040, (0.12, 0.12), (-0.22, 0.06), True),
    ("날기", 100,      (0.14, 0.25, -0.20),  (0.88, 0.22, -0.42),  ((-0.92, -0.32, 0.00), 1.00),   0,  4, 38, -0.060, (0.08, 0.16), (-0.20, 0.12), True),
]
DASH_SHOUT = tuple(i for i, k in enumerate(DASH_KEYS) if k[-1])
SHOUT_FRAMES["dash"] = DASH_SHOUT
DASH_MIN_TIP_Z = float(os.environ.get("VOLF_DASH_TIP_Z", "0.03"))   # dragged blade tip stays above the ground
air_log = []

def dash_action():
    pb = arm.pose.bones
    arm.animation_data.action = bpy.data.actions["chop"]
    sc.frame_set(COMBAT_FRAME); fix_chop_pose()
    base = {b.name: (b.rotation_quaternion.copy(), b.location.copy()) for b in pb}
    feet = {s: pb[f"{s}_Foot"].matrix.copy() for s in ("L", "R")}
    blade_len = max((sword.matrix_world.inverted() @ (o.matrix_world @ v.co)).z for o in sword.children_recursive
                    if o.type == "MESH" for v in o.data.vertices) * SWORD_SCALE   # grip -> tip
    dst = bpy.data.actions.new("dash")
    out = {}
    for i, (_, _, gofs, axv, lhand, yaw, lean, pitch, drop, front, rear, _) in enumerate(DASH_KEYS):
        for name, (q, l) in base.items():
            pb[name].rotation_quaternion = q; pb[name].location = l
        bpy.context.view_layer.update()
        hp = pb["Hip"]
        if drop:
            m = hp.matrix.copy(); m.translation.z -= drop; hp.matrix = m; bpy.context.view_layer.update()
        if pitch: rot_about(hp, hp.head.copy(), Quaternion(Vector((0, 1, 0)), -math.radians(pitch)))
        sp = pb["Spine01"]
        if yaw or lean:
            rot_about(sp, sp.head.copy(), Quaternion(Vector((0, 0, 1)), math.radians(yaw)) @ Quaternion(Vector((0, 1, 0)), -math.radians(lean)))
        for side, (fwd, lift) in (("L", front), ("R", rear)):
            fm = feet[side].copy(); fm.translation.x -= fwd; fm.translation.z += lift   # forward is -X
            set_leg(pb[f"{side}_Thigh"], pb[f"{side}_Calf"], pb[f"{side}_Foot"], fm.translation.copy())
            if lift <= 0: pb[f"{side}_Foot"].matrix = fm   # planted foot flat, lifted foot keeps the leg's angle
            bpy.context.view_layer.update()
        if gofs is None:
            sm = grip_hands(tilt=COMBAT_TILT)
        else:
            S = (pb["L_Upperarm"].head + pb["R_Upperarm"].head) / 2
            ax = Vector(axv).normalized(); G = S + Vector(gofs)
            tip = G + ax * blade_len
            if tip.z < DASH_MIN_TIP_Z:   # raise the blade just enough that the tip clears the ground
                h = Vector((ax.x, ax.y, 0)).normalized(); z = max(-0.99, (DASH_MIN_TIP_Z - G.z) / blade_len)
                ax = (h * math.sqrt(1 - z * z) + Vector((0, 0, z))).normalized()
            set_leg(pb["R_Upperarm"], pb["R_Forearm"], pb["R_Hand"], G + ax * HAND_GAP)
            G = pb["R_Hand"].head - ax * HAND_GAP
            if lhand is None:   # both hands on the grip
                set_leg(pb["L_Upperarm"], pb["L_Forearm"], pb["L_Hand"], G - ax * HAND_GAP)
            else:               # one-handed drag, free left arm thrown forward
                d, reach = lhand
                Ls = pb["L_Upperarm"].head.copy()
                ll = (pb["L_Forearm"].head - Ls).length + (pb["L_Hand"].head - pb["L_Forearm"].head).length
                set_leg(pb["L_Upperarm"], pb["L_Forearm"], pb["L_Hand"], Ls + Vector(d).normalized() * ll * reach)
            x = Vector((0, 1, 0)).cross(ax).normalized(); y = ax.cross(x)
            sm = Matrix((x, y, ax)).transposed().to_4x4(); sm.translation = G
        sword_mats[("dash", i)] = sm
        out[i] = {b.name: (b.rotation_quaternion.copy(), b.location.copy()) for b in pb}
    arm.animation_data.action = dst
    for i, vals in out.items():
        for name, (q, l) in vals.items():
            p = pb[name]; p.rotation_quaternion = q; p.location = l
            p.keyframe_insert("rotation_quaternion", frame=i); p.keyframe_insert("location", frame=i)
    return dst

# ---- basic motions, same method as lucien3d/blender/render_walk.py: a Tripo clip sampled over one cycle,
# Hip x/y pinned over its rest position (in place, height bob kept), optional loop fix (VOLF_LOOPFIX=1 bends the
# idle cycle end onto its start). "dash" = the run clip with the greatsword held in the ready grip (as combat/slash key 1).
# jobs: idle:8:6:78  walk:8:0:28  dash:8:0:16
def clip_baked(name, src, f0, f1, n, held, loopfix):
    pb = arm.pose.bones
    for p in pb: p.rotation_mode = "QUATERNION"
    arm.animation_data.action = None
    for p in pb: p.rotation_quaternion = Quaternion(); p.location = (0, 0, 0); p.scale = (1, 1, 1)
    bpy.context.view_layer.update(); hip_rest = pb["Hip"].matrix.copy()
    def basis(t):
        arm.animation_data.action = src; sc.frame_set(int(t), subframe=t - int(t))
        b = {p.name: (p.location.copy(), p.rotation_quaternion.copy()) for p in pb}
        arm.animation_data.action = None; return b
    s0, e = basis(f0), basis(f1)
    ready = None
    if held and SWORD:   # dash: both arms keep the combat-idle ready pose relative to the chest, sword with them
        arm.animation_data.action = bpy.data.actions["chop"]; sc.frame_set(COMBAT_FRAME); fix_chop_pose()
        sm0 = grip_hands(tilt=COMBAT_TILT)
        ready = ({p.name: p.rotation_quaternion.copy() for p in pb if p.name[:2] in ("L_", "R_")
                  and not any(t in p.name for t in ("Thigh", "Calf", "Foot", "Toe"))}, pb["Spine02"].matrix.inverted() @ sm0)
        arm.animation_data.action = None
    out = {}
    for i in range(n):
        t = f0 + (f1 - f0) * i / n; u = i / n; b = basis(t)
        for nm, (l, q) in b.items():
            if loopfix: l, q = l + (s0[nm][0] - e[nm][0]) * u, Quaternion().slerp(s0[nm][1] @ e[nm][1].inverted(), u) @ q
            pb[nm].location, pb[nm].rotation_quaternion = l, q
        bpy.context.view_layer.update()
        hp = pb["Hip"]; m = hp.matrix.copy(); m.translation.x, m.translation.y = hip_rest.translation.x, hip_rest.translation.y
        hp.matrix = m; bpy.context.view_layer.update()
        if ARM_OUT and not ready:
            for side, sg in (("R", 1), ("L", -1)):   # about the body's forward axis: elbow moves out to that side
                ua = pb[f"{side}_Upperarm"]; rot_about(ua, ua.head.copy(), Quaternion(Vector((1, 0, 0)), sg * ARM_OUT))
        if ready:
            for nm, q in ready[0].items(): pb[nm].rotation_quaternion = q.copy(); pb[nm].location = (0, 0, 0)
            bpy.context.view_layer.update()
            sword_mats[(name, i)] = pb["Spine02"].matrix @ ready[1]
        out[i] = {p.name: (p.rotation_quaternion.copy(), p.location.copy()) for p in pb}
    dst = bpy.data.actions.new(name + "_inplace")
    arm.animation_data.action = dst
    for i, vals in out.items():
        for nm, (q, l) in vals.items():
            p = pb[nm]; p.rotation_quaternion = q; p.location = l
            p.keyframe_insert("rotation_quaternion", frame=i); p.keyframe_insert("location", frame=i)
    return dst

# VOLF_OVERLAP=1: per frame, count arm faces crossing the greatsword/scabbard (art/foes_tools/meshcheck.py) -> overlap.txt
OVERLAP = os.environ.get("VOLF_OVERLAP") == "1"
overlap_log = []
if OVERLAP:
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "foes_tools")); import meshcheck
    ARM_FACES, ARM_LABEL = meshcheck.faces_by_groups(body, lambda n: n[:2] in ("L_", "R_") and any(
        t in n for t in ("Upperarm", "Forearm", "Elbow", "Hand", "Pinky", "Ring", "Mid", "Index", "Thumb")), labels=True,
        vtest=meshcheck.arm_tube(arm, float(os.environ.get("VOLF_ARM_TUBE", "0.075"))))
    from collections import Counter
    _af = set(ARM_FACES)   # torso = the rest of the body: how far the blade sits off the back (float check)
    TORSO_FACES = [p.index for p in body.data.polygons if p.index not in _af]
if BACK_BONE and SWORD:   # strap the back sword to BACK_BONE where it sits in the rest pose
    _act = arm.animation_data.action; arm.animation_data.action = None
    for p in arm.pose.bones: p.rotation_mode = "QUATERNION"; p.rotation_quaternion = Quaternion(); p.location = (0, 0, 0)
    bpy.context.view_layer.update()
    BACK_REL = arm.pose.bones[BACK_BONE].matrix.inverted() @ back_matrix_fixed()
    arm.animation_data.action = _act
# VOLF_ARM_OUT="deg": idle/walk/dashrun clips: both upper arms turned out from the body by this much (elbows a little wider)
ARM_OUT = math.radians(float(os.environ.get("VOLF_ARM_OUT", "0")))
CLIP_SRC = {"idle": "idle", "walk": "walk", "dashrun": "run"}
for action_name, n, start, end in JOBS:
    if action_name in CLIP_SRC:
        act = clip_baked(action_name, bpy.data.actions[CLIP_SRC[action_name]], start, end, n, action_name in HELD,
                         os.environ.get("VOLF_LOOPFIX") == "1" and action_name == "idle")
        f0, f1 = 0, n; frames = list(range(n))
    elif action_name == "dash":
        act = dash_action(); n = len(DASH_KEYS); f0, f1 = 0, n
        frames = list(range(n))
        import json   # key table for keysheet.py / the game (name, ms, shout)
        json.dump([dict(name=k[0], ms=k[1], hit=False, shout=k[-1]) for k in DASH_KEYS],
                  open(os.path.join(OUT, "keys.json"), "w", encoding="utf-8"), ensure_ascii=False)
    elif action_name == "slash":
        act = slash_action(); n = len(SLASH_KEYS); f0, f1 = 0, n
        frames = list(range(n))
    elif action_name == "combat":
        act = combat_idle_action(n); f0, f1 = 0, n
        frames = list(range(n))
    else:
        act = bpy.data.actions[action_name]
        f0, f1 = act.frame_range
        if start is not None: f0, f1 = start, end
        frames = [round(f0 + (f1 - f0) * i / n) for i in range(n)]
    if action_name == "chop" and FIX_CHOP:
        act = baked_fixed_action(act, frames)
    arm.animation_data.action = act
    # remove linear root motion (treadmill): hip drift between f0 and f1, in armature space
    arm.location = (0, 0, 0); pivot.rotation_euler = (0, 0, 0)
    def hip_at(f):
        sc.frame_set(int(f), subframe=f - int(f))
        return arm.pose.bones["Hip"].head.copy()
    h0, h1 = hip_at(f0), hip_at(f1)
    if action_name in ("combat", "slash", "dash") or action_name in CLIP_SRC: h1 = h0  # in place, no root motion
    for dname, yaw in DIRS.items():
        pivot.rotation_euler = (0, 0, math.radians(yaw))
        for i, f in enumerate(frames):
            t = (f - f0) / (f1 - f0)
            drift = h0 + (h1 - h0) * t   # also cancels the start offset so the hip stays over the origin
            sc.frame_set(int(f), subframe=f - int(f))
            off = arm.matrix_basis.to_3x3() @ Vector((drift.x, drift.y, drift.z))
            arm.location = (-off.x, -off.y, 0)
            sc.frame_set(int(f), subframe=f - int(f))
            if SWORD:
                bpy.context.view_layer.update()
                held = action_name in HELD
                sm = sword_mats[(action_name, f)] if held else back_matrix()
                S3 = Matrix.Diagonal((SWORD_SCALE,) * 3).to_4x4()
                k = SLASH_SSCALE.get(f, 1.0) if action_name == "slash" else 1.0
                sword.matrix_world = arm.matrix_world @ sm @ Matrix.Diagonal((SWORD_SCALE * BLADE_WIDE * k, SWORD_SCALE * k, SWORD_SCALE * k)).to_4x4()
                scabbard.matrix_world = arm.matrix_world @ back_matrix() @ S3
            if OVERLAP and SWORD and dname == next(iter(DIRS)):   # same 3D pose for every direction: check once per frame
                bpy.context.view_layer.update()
                det = {}
                pairs, nf, dmin = meshcheck.check(bpy.context.evaluated_depsgraph_get(), body, ARM_FACES,
                                                  [sword] + list(sword.children_recursive) + [scabbard] + list(scabbard.children_recursive), detail=det)
                bones = dict(Counter(ARM_LABEL[f] for f in det.pop("_faces")))
                tp, _, td = meshcheck.check(bpy.context.evaluated_depsgraph_get(), body, TORSO_FACES, [sword] + list(sword.children_recursive))
                sw = back_log.get("last", (0, 0, 0))
                # inner face of the sheath along its length (mouth -> tip, 9 points): distance to the back/coat surface
                bm_ = arm.matrix_world @ back_matrix(); R3 = bm_.to_3x3()
                ax_, nrm = R3.col[2].normalized(), R3.col[1].normalized()
                L_ = 0.66 * SWORD_SCALE; th = 0.025 * SWORD_SCALE
                pts = [bm_.translation + ax_ * (L_ * (0.05 + 0.9 * k / 8)) - nrm * th for k in range(9)]
                gaps = meshcheck.surface_gaps(bpy.context.evaluated_depsgraph_get(), body, TORSO_FACES, pts)
                gap_txt = "gaps=" + ",".join(f"{g:.3f}" for g in gaps)
                overlap_log.append(f"{action_name} {i} pairs={pairs} arm_faces={nf} min_dist={dmin:.4f} {det} {bones} | back_gap={td:.4f} back_pairs={tp} | stride={sw[0]:+.3f} swing={sw[1]:+.1f} tilt={sw[2]:+.1f} | {gap_txt}")
                print("OVERLAP", overlap_log[-1])
            sc.render.filepath = os.path.join(OUT, f"{action_name}_{dname}_{i:02d}.png")
            if not LOGONLY: bpy.ops.render.render(write_still=True)
            if occluder and SWORD and action_name in HELD and not LOGONLY:
                # sword layer: only sword pixels in front of the body AND the 3D head; pasted over the drawn head
                hidden = [body, scabbard] + [c for c in scabbard.children_recursive]
                for o in hidden: o.hide_render = True
                occluder.hide_render = False
                place_headcard(action_name, dname, i); headcard.hide_render = False
                sc.render.filepath = os.path.join(OUT, f"{action_name}_{dname}_{i:02d}_swd.png")
                bpy.ops.render.render(write_still=True)
                for o in hidden: o.hide_render = False
                occluder.hide_render = True; headcard.hide_render = True
            from bpy_extras.object_utils import world_to_camera_view
            if LOGONLY and occluder and SWORD and action_name in HELD: place_headcard(action_name, dname, i)
            px = []
            for b in ("L_Foot", "R_Foot", "L_ToeBase", "R_ToeBase", "Head", "HeadTop", "R_Hand", "L_Hand", "R_Upperarm", "L_Upperarm"):
                pbn = arm.pose.bones["Head"] if b == "HeadTop" else arm.pose.bones[b]
                w = arm.matrix_world @ (pbn.tail if b == "HeadTop" else pbn.head)
                c = world_to_camera_view(sc, cam, w)
                px.append(f"{b}=({c.x*RES:.0f},{(1-c.y)*RES:.0f},d{c.z:.2f})")
            if SWORD:
                for tag, ob in (("grip", sword), ("card", headcard)):
                    if ob is None: continue
                    c = world_to_camera_view(sc, cam, ob.matrix_world.translation)
                    px.append(f"{tag}=({c.x*RES:.0f},{(1-c.y)*RES:.0f},d{c.z:.2f})")
                bpy.context.view_layer.update()
                if action_name in HELD:   # blade axis ends (pommel, tip) for per-pixel depth in paste_heads
                    pts = [o.matrix_world @ v.co for o in [sword] + list(sword.children_recursive)
                           if o.type == "MESH" for v in o.data.vertices]
                    a, b = max(((p, q) for p in pts[::max(1, len(pts) // 200)] for q in pts[::max(1, len(pts) // 200)]),
                               key=lambda pq: (pq[0] - pq[1]).length_squared)   # blade = longest extent
                    for tag, w in (("pommel", a), ("tip", b)):
                        c = world_to_camera_view(sc, cam, w)
                        px.append(f"{tag}=({c.x*RES:.1f},{(1-c.y)*RES:.1f},d{c.z:.3f})")
            foot_log.append(f"{action_name} {dname} {i} " + " ".join(px))
            if action_name == "dash" and dname == next(iter(DIRS)):   # lowest body point above the ground (world z)
                dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg); me = ev.to_mesh()
                low = min((body.matrix_world @ v.co).z for v in me.vertices); ev.to_mesh_clear()
                air_log.append(f"dash {i} {DASH_KEYS[i][0]} lowest_point_z={low:.4f}"); print("AIR", air_log[-1])
open(os.path.join(OUT, "feet.txt"), "w").write("\n".join(foot_log))
if air_log: open(os.path.join(OUT, "air.txt"), "w", encoding="utf-8").write("\n".join(air_log) + "\n")
if OVERLAP: open(os.path.join(OUT, "overlap.txt"), "w").write("\n".join(overlap_log) + "\n")
print("RENDER_OK")




