# Hand-held props of the six NPCs, built from primitives in Blender (like the companions' rapier/staff in
# make_rapier.py / make_staff.py). Colours are sampled by eye from the current paper-craft art (ref/).
# Every prop is an empty "<name>" whose children are the meshes; units = armature units (Tripo body is 1.0 tall).
# Each prop's local frame: origin at the hold point, +Z = the prop's "up", -X = the side that faces forward.
import bpy, math
from mathutils import Vector, Matrix

_MATS = {}
def mat(name, rgb, emit=0.0):
    if name in _MATS: return _MATS[name]
    m = bpy.data.materials.new("prop_" + name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*[c ** 2.2 for c in rgb], 1)   # sRGB -> linear
    b.inputs["Roughness"].default_value = 0.8
    _MATS[name] = m; return m

C = dict(
    leather=(0.36, 0.22, 0.15), leather_d=(0.25, 0.15, 0.10), gold=(0.86, 0.66, 0.26), page=(0.93, 0.88, 0.74),
    wood=(0.52, 0.33, 0.19), wood_d=(0.38, 0.23, 0.13), foam=(0.97, 0.94, 0.86), beer=(0.88, 0.62, 0.22),
    glass=(1.0, 0.86, 0.45), sack=(0.93, 0.89, 0.78), cord=(0.55, 0.38, 0.24), rope=(0.80, 0.68, 0.48),
    iron=(0.50, 0.50, 0.52), iron_d=(0.36, 0.36, 0.38), teal=(0.25, 0.72, 0.66),
)

def _new(kind, parent, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), m=None, **kw):
    getattr(bpy.ops.mesh, "primitive_" + kind + "_add")(location=(0, 0, 0), **kw)
    o = bpy.context.object
    o.scale = scale; o.rotation_euler = [math.radians(a) for a in rot]; o.location = loc
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if m: o.data.materials.append(m)
    o.parent = parent
    for p in o.data.polygons: p.use_smooth = kind in ("uv_sphere", "cylinder", "torus", "cone")
    return o

def _root(name):
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e); return e

def tome(name="tome", w=0.105, h=0.135, t=0.045):
    """closed thick book standing upright, spine on the character's left (+Y is the character's right)."""
    r = _root(name)
    _new("cube", r, scale=(t / 2, w / 2, h / 2), m=mat("leather", C["leather"]))
    _new("cube", r, loc=(0.003, 0.004, 0), scale=(t / 2 - 0.004, w / 2 - 0.002, h / 2 - 0.006), m=mat("page", C["page"]))
    for sy in (-1, 1):
        for sz in (-1, 1):   # gold corner plates on the front cover
            _new("cube", r, loc=(-t / 2 - 0.002, sy * (w / 2 - 0.014), sz * (h / 2 - 0.014)), scale=(0.003, 0.014, 0.014), m=mat("gold", C["gold"]))
    _new("cube", r, loc=(-t / 2 - 0.004, 0.012, h / 2 - 0.035), scale=(0.002, 0.012, 0.022), m=mat("gold", C["gold"]))   # bookmark tag
    return r

def open_book(name="openbook", w=0.085, h=0.115, t=0.012, ang=28):
    """open book: two halves in a shallow V, pages face -X (forward/up after the hold tilt)."""
    r = _root(name)
    for s in (-1, 1):
        half = _root(name + ("_L" if s < 0 else "_R")); half.parent = r
        _new("cube", half, loc=(0, s * w / 2, 0), scale=(t / 2, w / 2, h / 2), m=mat("leather", C["leather"]))
        _new("cube", half, loc=(-t / 2 - 0.004, s * (w / 2 - 0.002), 0), scale=(0.004, w / 2 - 0.006, h / 2 - 0.006), m=mat("page", C["page"]))
        _new("cube", half, loc=(t / 2 + 0.001, s * (w - 0.012), h / 2 - 0.012), scale=(0.002, 0.012, 0.012), m=mat("gold", C["gold"]))
        _new("cube", half, loc=(t / 2 + 0.001, s * (w - 0.012), -h / 2 + 0.012), scale=(0.002, 0.012, 0.012), m=mat("gold", C["gold"]))
        half.rotation_euler = (0, 0, math.radians(s * ang))
    return r

def tray_mug(name="tray"):
    """round wooden tray (origin = under its centre, held on the palm) with a foaming wooden mug."""
    r = _root(name)
    _new("cylinder", r, loc=(0, 0, 0.008), scale=(0.088, 0.088, 0.008), m=mat("wood", C["wood"]), vertices=40)
    _new("torus", r, loc=(0, 0, 0.016), m=mat("wood_d", C["wood_d"]), major_radius=0.084, minor_radius=0.007, major_segments=40, minor_segments=8)
    mx, my = -0.01, 0.0
    _new("cylinder", r, loc=(mx, my, 0.05), scale=(0.028, 0.028, 0.034), m=mat("wood", C["wood"]), vertices=24)
    for z in (0.028, 0.072):
        _new("torus", r, loc=(mx, my, z), m=mat("gold", C["gold"]), major_radius=0.029, minor_radius=0.0035, major_segments=24, minor_segments=6)
    _new("uv_sphere", r, loc=(mx, my, 0.088), scale=(0.031, 0.031, 0.016), m=mat("foam", C["foam"]), segments=20, ring_count=10)
    _new("torus", r, loc=(mx, my + 0.034, 0.05), rot=(90, 0, 0), m=mat("wood_d", C["wood_d"]), major_radius=0.016, minor_radius=0.005, major_segments=16, minor_segments=6)
    return r

def lantern(name="lantern"):
    """small lantern hanging from the hand: origin = top of the ring (in the fist), body below."""
    r = _root(name)
    _new("torus", r, loc=(0, 0, -0.012), rot=(90, 0, 0), m=mat("gold", C["gold"]), major_radius=0.012, minor_radius=0.003, major_segments=16, minor_segments=6)
    _new("cone", r, loc=(0, 0, -0.034), scale=(1, 1, 1), m=mat("gold", C["gold"]), radius1=0.026, radius2=0.008, depth=0.022, vertices=6)
    _new("cylinder", r, loc=(0, 0, -0.07), scale=(0.022, 0.022, 0.026), m=mat("glass", C["glass"]), vertices=6)
    for a in range(6):   # frame posts
        t = math.radians(a * 60 + 30)
        _new("cube", r, loc=(0.023 * math.cos(t), 0.023 * math.sin(t), -0.07), scale=(0.0025, 0.0025, 0.027), m=mat("gold", C["gold"]))
    _new("cylinder", r, loc=(0, 0, -0.1), scale=(0.027, 0.027, 0.005), m=mat("gold", C["gold"]), vertices=6)
    return r

def sack(name="sack"):
    """cream flour sack hugged to the belly: origin at its centre, tied neck on top."""
    r = _root(name)
    _new("uv_sphere", r, scale=(0.055, 0.075, 0.07), m=mat("sack", C["sack"]), segments=24, ring_count=12)
    _new("cone", r, loc=(0, 0, 0.085), m=mat("sack", C["sack"]), radius1=0.012, radius2=0.03, depth=0.04, vertices=12)
    _new("torus", r, loc=(0, 0, 0.07), m=mat("cord", C["cord"]), major_radius=0.016, minor_radius=0.004, major_segments=16, minor_segments=6)
    _new("cube", r, loc=(-0.053, 0, 0.0), rot=(0, 0, 0), scale=(0.002, 0.012, 0.024), m=mat("gold", C["gold"]))   # wheat mark
    return r

def hand_bell(name="bell"):
    """brass hand bell: origin in the fist on the wooden handle, cup hangs below (mouth down)."""
    r = _root(name)
    _new("cylinder", r, loc=(0, 0, 0.0), scale=(0.011, 0.011, 0.03), m=mat("wood", C["wood"]), vertices=12)
    _new("uv_sphere", r, loc=(0, 0, 0.032), scale=(0.014, 0.014, 0.01), m=mat("wood", C["wood"]), segments=12, ring_count=8)
    _new("cone", r, loc=(0, 0, -0.058), m=mat("gold", C["gold"]), radius1=0.04, radius2=0.016, depth=0.055, vertices=24)
    _new("torus", r, loc=(0, 0, -0.084), m=mat("gold", C["gold"]), major_radius=0.039, minor_radius=0.005, major_segments=24, minor_segments=6)
    return r

def rope_coil(name="rope"):
    """coil of rope hanging from the hand: origin at the top of the loops (in the fist)."""
    r = _root(name)
    for i in range(4):
        _new("torus", r, loc=(0, -0.006 * i, -0.06 - 0.004 * i), rot=(90, 0, 4 * i), m=mat("rope", C["rope"]),
             major_radius=0.058, minor_radius=0.009, major_segments=32, minor_segments=8)
    return r

def hammer(name="hammer", L=0.30):
    """smith's hammer: origin = grip point (low on the handle), +Z = handle -> head; head long axis along X."""
    r = _root(name)
    _new("cylinder", r, loc=(0, 0, L * 0.42), scale=(0.013, 0.013, L * 0.5), m=mat("wood", C["wood"]), vertices=12)
    _new("cylinder", r, loc=(0, 0, -0.035), scale=(0.016, 0.016, 0.012), m=mat("gold", C["gold"]), vertices=8)   # pommel cap
    _new("cube", r, loc=(0, 0, L * 0.92), scale=(0.072, 0.042, 0.042), m=mat("iron", C["iron"]))
    for s in (-1, 1):
        _new("cylinder", r, loc=(s * 0.078, 0, L * 0.92), rot=(0, 90, 0), scale=(0.038, 0.038, 0.01), m=mat("iron_d", C["iron_d"]), vertices=8)
    _new("cube", r, loc=(0, -0.0435, L * 0.92), scale=(0.022, 0.002, 0.022), m=mat("teal", C["teal"]))   # rune
    _new("cube", r, loc=(0, 0.0435, L * 0.92), scale=(0.022, 0.002, 0.022), m=mat("teal", C["teal"]))
    return r

BUILD = dict(tome=tome, openbook=open_book, tray=tray_mug, lantern=lantern, sack=sack, bell=hand_bell, rope=rope_coil, hammer=hammer)
