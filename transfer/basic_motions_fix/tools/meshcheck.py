# Mesh-intersection check for the renderers (Blender side): does one set of body faces cut through another object?
# Uses the posed (armature-deformed) meshes in world space, outline shells switched off.
#   faces_by_groups(obj, test) -> polygon indices whose majority vertex group name passes test(name)
#   arm_tube(arm_obj, r_upper) -> vtest keeping only the sleeve of the upper arm (drops shoulder fur/pauldron weighted to it)
#   check(dg, a_obj, a_faces, b_objs, b_faces=None) -> (crossing triangle pairs, a-vertices inside b, min distance a->b surface)
import bpy
from mathutils.bvhtree import BVHTree


def faces_by_groups(obj, test, labels=False, vtest=None):
    """vtest(vertex, group name) -> bool: optional extra per-vertex filter (rest-pose geometry)"""
    names = {g.index: g.name for g in obj.vertex_groups}
    vg = {v.index: names[max(v.groups, key=lambda g: g.weight).group] for v in obj.data.vertices if v.groups}
    keep = {i for i, n in vg.items() if test(n) and (vtest is None or vtest(obj.data.vertices[i], n))}
    out = [p.index for p in obj.data.polygons if sum(i in keep for i in p.vertices) * 2 > len(p.vertices)]
    if not labels: return out
    from collections import Counter
    return out, {f: Counter(vg.get(i, "?") for i in obj.data.polygons[f].vertices).most_common(1)[0][0] for f in out}


def _world_mesh(dg, obj, faces=None, with_idx=False):
    mods = [m for m in obj.modifiers if m.type == "SOLIDIFY" and m.show_viewport]
    for m in mods: m.show_viewport = False
    dg.update()
    ev = obj.evaluated_get(dg); me = ev.to_mesh()
    mw = obj.matrix_world
    verts = [mw @ v.co for v in me.vertices]
    sel = [p for p in me.polygons if faces is None or p.index in faces]
    polys = [tuple(p.vertices) for p in sel]; idx = [p.index for p in sel]
    ev.to_mesh_clear()
    for m in mods: m.show_viewport = True
    dg.update()
    return (verts, polys, idx) if with_idx else (verts, polys)


def check(dg, a_obj, a_faces, b_objs, b_faces=None, detail=None):
    """returns (crossing triangle pairs, a-faces involved, smallest a-vertex -> b-surface distance).
    b_objs are merged into one tree. detail: optional dict filled with {b object name: pairs, "_faces": a-face indices}."""
    fa = set(a_faces) if a_faces is not None else None
    va, pa, pa_idx = _world_mesh(dg, a_obj, fa, True)
    used = sorted({i for p in pa for i in p})
    ta = BVHTree.FromPolygons(va, pa)
    vb, pb_, owner = [], [], []
    for ob in b_objs:
        if ob.type != "MESH": continue
        v, p = _world_mesh(dg, ob, set(b_faces) if b_faces is not None else None)[:2]
        o = len(vb); vb += v; pb_ += [tuple(i + o for i in q) for q in p]; owner += [ob.name] * len(p)
    if not pb_: return 0, 0, 1e9
    tb = BVHTree.FromPolygons(vb, pb_)
    ov = ta.overlap(tb)
    hit_faces = {pa_idx[x] for x, _ in ov}
    if detail is not None:
        for _, y in ov: detail[owner[y]] = detail.get(owner[y], 0) + 1
        detail["_faces"] = hit_faces
    dmin = 1e9
    for i in used:
        h = tb.find_nearest(va[i])
        if h[0] is not None and h[3] < dmin: dmin = h[3]
    return len(ov), len(hit_faces), dmin


def arm_tube(arm_obj, r_upper=0.075):
    """vertex filter: upper-arm vertices within r_upper of the shoulder->elbow line (rest pose); other groups pass"""
    from mathutils.geometry import intersect_point_line
    B = arm_obj.data.bones
    seg = {s: (B[f"{s}_Upperarm"].head_local, B[f"{s}_Forearm"].head_local) for s in "LR"}
    def vt(v, n):
        if not n.endswith("_Upperarm"): return True
        h, t = seg[n[0]]
        _, f = intersect_point_line(v.co, h, t); f = min(1.0, max(0.0, f))
        return (v.co - (h + (t - h) * f)).length < r_upper
    return vt


def surface_gaps(dg, a_obj, a_faces, pts):
    """signed distance from each world point to a_obj's (posed) faces: + = outside the surface (gap), - = sunk in"""
    va, pa = _world_mesh(dg, a_obj, set(a_faces) if a_faces is not None else None)[:2]
    t = BVHTree.FromPolygons(va, pa)
    out = []
    for p in pts:
        co, nor, _, d = t.find_nearest(p)
        out.append(d if (p - co).dot(nor) >= 0 else -d)
    return out
