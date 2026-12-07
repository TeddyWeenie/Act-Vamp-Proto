# Tripo models a second front (brooch, ruff, lapels) on the BACK of these chibi bodies. The 3D hair used to hide the
# upper back; once the 3D head is swapped for a drawn head, those bumps show up through the cel shading and outline.
# flatten(): in the rest pose (forward -X, right +Y, up +Z, feet z=0), push every non-head vertex of the upper-back
# patch onto one smooth surface fitted to that patch, so it reads as a plain coat back like the concept back view.
# Front-facing parts (x < surface - DEPTH) are never touched. Works on the mesh data, so it follows every pose,
# direction and frame alike. Call right after import, BEFORE backproj.prepare() and before any posing / head cut.
# env: VOLF_BACKFLAT="ymax,z0,z1[;ymax,z0,z1...]"  (union of boxes: half width and height range, world units at rest)
import bpy, numpy as np
from mathutils import Vector

def flatten(body, boxes, feather_y=0.02, feather_z=0.02, depth=0.035, head_group="Head"):
    me = body.data; M = body.matrix_world; Mi = M.inverted()
    co = np.array([tuple(M @ v.co) for v in me.vertices])
    gi = body.vertex_groups[head_group].index if head_group in body.vertex_groups else -1
    dom = np.array([max(v.groups, key=lambda g: g.weight).group if v.groups else -1 for v in me.vertices])
    y, z, x = co[:, 1], co[:, 2], co[:, 0]
    inner = np.zeros(len(y), bool)
    for ymax, z0, z1 in boxes: inner |= (np.abs(y) <= ymax) & (z >= z0) & (z <= z1)
    inner &= dom != gi
    # back envelope on a 0.01 grid (max x per cell), then x = a + b*z + c*z^2 + d*y^2 (left/right symmetric)
    pts = {}
    for yy, zz, xx in zip(y[inner], z[inner], x[inner]):
        k = (round(yy / 0.01), round(zz / 0.01)); pts[k] = max(pts.get(k, -9), xx)
    P = np.array([(k[0] * 0.01, k[1] * 0.01, v) for k, v in pts.items()])
    A = np.stack([np.ones(len(P)), P[:, 1], P[:, 1] ** 2, P[:, 0] ** 2], 1)
    coef = np.linalg.lstsq(A, P[:, 2], rcond=None)[0]
    S = coef[0] + coef[1] * z + coef[2] * z ** 2 + coef[3] * y ** 2
    def ramp(t, f): return np.clip(t / f, 0, 1) ** 2 * (3 - 2 * np.clip(t / f, 0, 1))
    w = np.zeros(len(y))
    for ymax, z0, z1 in boxes:
        w = np.maximum(w, ramp(ymax + feather_y - np.abs(y), feather_y) * ramp(z - (z0 - feather_z), feather_z) * ramp(z1 + feather_z - z, feather_z))
    w[(dom == gi) | (x < S - depth)] = 0
    moved = 0
    for i in np.nonzero(w > 0)[0]:
        p = Vector(co[i]); p.x = x[i] + w[i] * (S[i] - x[i])
        me.vertices[i].co = Mi @ p; moved += 1
    at = me.attributes.get("flatw") or me.attributes.new("flatw", "FLOAT", "POINT")
    at.data.foreach_set("value", w.astype(np.float32))   # backproj.py paints these with the concept back at full weight
    me.update()
    print("BACKFLAT ok", moved, "verts, surface", np.round(coef, 4).tolist())
    return moved
