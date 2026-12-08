# Copy of art/foes_tools/split_views_foe.py (only change: thin-run ground line test). Variant of volf3d/blender/split_views.py for the enemy sheets (same output layout: 1024 canvas, 860 px tall figure,
# feet / lowest point 70 px above the bottom, names front, right_of_char(col2), back, left_of_char(col4)).
# Differences: enclosed background pockets (e.g. between a spear and the body) are cleared at any height (strict colour match),
# touching views are cut at the thinnest column, and each view keeps only its own blobs (drops a neighbour's sliver).
import sys, numpy as np
from PIL import Image
from scipy import ndimage
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB"); a = np.asarray(im).astype(int); H, W, _ = a.shape
bg = np.median(a[:10].reshape(-1, 3), axis=0)
near = np.abs(a - bg).max(2) <= 30
lab, _ = ndimage.label(near)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
ext = np.isin(lab, list(border))
strict = np.abs(a - bg).max(2) <= 10          # flat #d9d9d9 pockets, not painted light parts
l2, n2 = ndimage.label(strict); s2 = ndimage.sum(strict, l2, range(n2 + 1))
ext |= np.isin(l2, np.where(s2 > 150)[0]) & strict
m = ~ext
rows = m.mean(1); cand = np.where(rows > 0.85)[0]
# npc3d: only thin runs (<= 8 rows) are the ground line; wide hat brims / skirt hems that span the sheet are kept
line = []
for r in np.split(cand, np.where(np.diff(cand) > 1)[0] + 1):
    if 0 < len(r) <= 8: line = list(r)   # keep the lowest thin run only
print("line rows", line)
for y in line: m[max(0, y - 3):y + 4] = False
colp = m.sum(0) > 3
segs = []; x = 0
while x < W:
    if colp[x]:
        s = x
        while x < W and colp[x]: x += 1
        if x - s > 40: segs.append((s, x))
    x += 1
print("segments", segs)
def own_blobs(sub):
    l, n = ndimage.label(sub); sz = ndimage.sum(sub, l, range(n + 1)); sz[0] = 0
    return np.isin(l, np.where(sz > 0.02 * sz.max())[0])
masks = []
for s, e in segs:
    sub = np.zeros_like(m); sub[:, s:e] = m[:, s:e]; masks.append(own_blobs(sub))
# views that touch in x but not in pixels: split a run into its two biggest blobs (small bits go to the nearer one)
while len(masks) < 4:
    k = max(range(len(segs)), key=lambda i: segs[i][1] - segs[i][0])
    l, n = ndimage.label(masks[k]); sz = ndimage.sum(masks[k], l, range(n + 1)); sz[0] = 0
    big = np.argsort(sz)[::-1][:2]; assert sz[big[1]] > 0.2 * sz[big[0]], "views really overlap"
    cx = [np.where(l == b)[1].mean() for b in big]
    A = np.zeros_like(m); B = np.zeros_like(m)
    for j in range(1, n + 1):
        if not sz[j]: continue
        x = np.where(l == j)[1].mean(); (A if abs(x - cx[0]) < abs(x - cx[1]) else B)[l == j] = True
    if cx[0] > cx[1]: A, B = B, A
    print("split run", segs[k], "into two blobs")
    masks[k:k + 1] = [A, B]; segs[k:k + 1] = [segs[k], segs[k]]
boxes = []
for k in masks:
    ys = np.where(k.any(1))[0]; xs = np.where(k.any(0))[0]; boxes.append((xs[0], ys[0], xs[-1] + 1, ys[-1] + 1))
maxh = max(b[3] - b[1] for b in boxes); scale = 860 / maxh
foot = max(b[3] for b in boxes)
names = ["front", "right_of_char", "back", "left_of_char"]
for (x0, y0, x1, y1), k, n in zip(boxes, masks, names):
    rgb = np.asarray(im).copy(); rgb[~k] = 255
    img = Image.fromarray(rgb.astype("uint8")); top = foot - maxh
    crop = img.crop((x0, top, x1, foot)).resize((round((x1 - x0) * scale), 860), Image.LANCZOS)
    c = Image.new("RGB", (1024, 1024), "white"); c.paste(crop, ((1024 - crop.width) // 2, 1024 - 70 - 860))
    c.save(f"{out}/view_{n}.png"); print(n, crop.size)
