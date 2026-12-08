# Copy of volf3d/blender/paste_keys.py: shout frames come from keys.json written by render_attack.py.
# Pastes the drawn heads onto headless renders, anchored at the Head bone's screen position.
# usage: python paste_heads.py <render_dir> <heads_dir> <out_dir> [scale] [anchor_v]
import sys, os, re, glob
from PIL import Image
rd, hd, od = sys.argv[1], sys.argv[2], sys.argv[3]
SCALE = float(sys.argv[4]) if len(sys.argv) > 4 else 0.24
ANCHOR_V = float(sys.argv[5]) if len(sys.argv) > 5 else 0.80   # fraction of head height that sits on the neck
import json
_K = json.load(open(os.path.join(rd, "keys.json"), encoding="utf-8"))
SHOUT = {a: tuple(i for i, k in enumerate(_K) if k["shout"]) for a in ("thrust", "cast", "rest", "dash")}   # frames that use the shouting face (from the key table)
os.makedirs(od, exist_ok=True)
# VOLF_HEAD_DY="BL:10,BR:10": per-direction drop (px, down = +) for head drawings whose neck was cut off
HEAD_DY = {k: int(v) for k, v in (p.split(":") for p in os.environ.get("VOLF_HEAD_DY", "").split(",") if p)}
heads = {}
for f in glob.glob(os.path.join(hd, "head_*.png")):
    _, d, e = os.path.basename(f)[:-4].split("_")
    im = Image.open(f)
    heads[(d, e)] = im.resize((round(im.width * SCALE), round(im.height * SCALE)), Image.LANCZOS)
pos, blade = {}, {}
for line in open(os.path.join(rd, "feet.txt")):
    m = re.match(r"(\w+) (\w+) (\d+) .*Head=\((\d+),(\d+)", line)
    if not m: continue
    k = (m[1], m[2], int(m[3])); pos[k] = (int(m[4]), int(m[5]))
    v = dict(re.findall(r"(card|pommel|tip|R_Hand|L_Hand)=\(([^)]*)\)", line))
    if len(v) == 5:
        blade[k] = {t: [float(x.lstrip("d")) for x in v[t].split(",")] for t in v}

def is_hand(im, x, y):
    r, g, b_, a = im.getpixel((x, y)); return r - g > 70 and b_ - g > 70   # key colour incl. antialiased edges

def lift_hands(swd, base):
    """replace the hand key colour in the sword layer with the real hand pixels of the base render"""
    S = swd.load(); B = base.load()
    for y in range(swd.height):
        for x in range(swd.width):
            if S[x, y][3] and is_hand(swd, x, y): S[x, y] = B[x, y]
    return swd

_O = float(os.environ.get("VOLF_ORTHO", "2.1")); UNIT = _O / round(round(256 / 1.2 * _O) * float(os.environ.get("VOLF_RESK", "2")))   # world units per pixel (same RES formula as the renderer)
def sword_behind_head(swd, k, head_mask, box):
    """drop sword-layer pixels hidden by the drawn head. The drawn head is treated as a solid
    ellipsoid (not a flat card) the size of the drawing, centred on the 3D head; blade depth is
    interpolated along the screen line pommel->tip. A sword pixel survives only if it is nearer
    the camera than the head's front surface at that pixel."""
    b = blade.get(k)
    if b is None: return swd
    (px, py, pd), (tx, ty, td), cd = b["pommel"], b["tip"], b["card"][2]
    hx, hy, hw, hh = box
    cx, cy = hx + hw / 2, hy + hh * 0.5
    rx, ry = hw * float(os.environ.get("VOLF_SKULL", "0.55")), hh * float(os.environ.get("VOLF_SKULL", "0.55"))   # head volume vs drawing size
    rz = rx * UNIT                            # depth radius = width radius, in world units
    dx, dy = tx - px, ty - py; L2 = dx * dx + dy * dy or 1.0
    a = swd.getchannel("A"); A = a.load(); H = head_mask.load()
    for y in range(max(0, hy), min(swd.height, hy + hh)):
        for x in range(max(0, hx), min(swd.width, hx + hw)):
            if not (A[x, y] and H[x, y]): continue
            if is_hand(swd, x, y):   # hand pixel: depth of the nearer-on-screen hand bone
                hb = min((b["R_Hand"], b["L_Hand"]), key=lambda q: (q[0] - x) ** 2 + (q[1] - y) ** 2)
                sd = hb[2]
            else:                    # blade pixel: depth along the screen line pommel->tip
                t = min(1.0, max(0.0, ((x - px) * dx + (y - py) * dy) / L2))
                sd = pd + (td - pd) * t
            e = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2
            front = cd - rz * max(0.0, e) ** 0.5   # head surface depth facing the camera
            if sd > front: A[x, y] = 0
    swd.putalpha(a); return swd
def drop_ghost(swd, near=3, weak=80):
    """remove faint stray outline pixels (a hidden head's edge line) from the sword layer:
    any pixel weaker than <weak> alpha that is not within <near> px of a solid weapon/hand pixel.
    Applied to every direction and frame alike."""
    import numpy as np
    from scipy import ndimage
    a = np.array(swd); al = a[:, :, 3]
    solid = ndimage.binary_dilation(al > 200, iterations=near)
    al[(al < weak) & ~solid] = 0
    return Image.fromarray(a)

for (act, d, i), (x, y) in pos.items():
    fn = os.path.join(rd, f"{act}_{d}_{i:02d}.png")
    if not os.path.exists(fn): continue
    base = Image.open(fn).convert("RGBA"); raw = base.copy()
    h = heads[(d, "shout" if i in SHOUT.get(act, ()) else "neutral")]
    hx, hy = round(x - h.width / 2), round(y - h.height * ANCHOR_V) + HEAD_DY.get(d, 0)
    base.alpha_composite(h, (hx, hy))
    swd = fn[:-4] + "_swd.png"
    if os.path.exists(swd):   # sword parts that are in front of the head go back on top
        mask = Image.new("L", base.size, 0); mask.paste(h.getchannel("A"), (hx, hy))
        layer = sword_behind_head(drop_ghost(Image.open(swd).convert("RGBA")), (act, d, i), mask, (hx, hy, h.width, h.height))
        base.alpha_composite(lift_hands(layer, raw))
    base.save(os.path.join(od, os.path.basename(fn)))
print("pasted", len(pos))

