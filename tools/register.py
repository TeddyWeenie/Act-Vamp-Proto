"""register.py <atlas.png> <cell width> <out.png> [upper fraction] [foot margin]

Lines up the frames of a walk or run atlas on the body instead of on the figure's outline.
Each frame is moved so that its upper body (head and torso, the top `upper fraction` of the figure,
default 0.55) overlaps frame 1's as closely as possible. The legs, which are what should move, are
left out of the match, so the body stays put while they swing. Afterwards the whole strip is moved
up or down together so the lowest foot of the cycle stands on the cell's ground line (`foot margin`
pixels above the bottom, default 24, the same as slice.py). Prints the shift used for each frame.
"""
import sys, json
import numpy as np
from PIL import Image

def best_shift(ref, mov, reach_x, reach_y):
    """(dx, dy) that makes mov overlap ref the most, searched coarse then fine."""
    def score(dx, dy):
        h, w = ref.shape
        a = ref[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)]
        b = mov[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
        inter = np.logical_and(a, b).sum(); union = np.logical_or(a, b).sum()
        return inter / union if union else 0
    best = (0, 0); top = -1
    for dy in range(-reach_y, reach_y + 1, 4):
        for dx in range(-reach_x, reach_x + 1, 4):
            s = score(dx, dy)
            if s > top: top, best = s, (dx, dy)
    cx, cy = best
    for dy in range(cy - 4, cy + 5):
        for dx in range(cx - 4, cx + 5):
            s = score(dx, dy)
            if s > top: top, best = s, (dx, dy)
    return best, top

def main():
    src, cw, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    upper = float(sys.argv[4]) if len(sys.argv) > 4 else 0.55
    margin = int(sys.argv[5]) if len(sys.argv) > 5 else 24
    atlas = Image.open(src).convert('RGBA'); n = atlas.width // cw; H = atlas.height
    cells = [atlas.crop((i * cw, 0, (i + 1) * cw, H)) for i in range(n)]
    masks = [np.array(c)[..., 3] > 40 for c in cells]
    def upper_mask(m):
        ys = np.where(m.any(axis=1))[0]; t, b = ys[0], ys[-1]
        u = m.copy(); u[int(t + (b - t) * upper):] = False
        return u
    ref = upper_mask(masks[0])
    shifts = [(0, 0)]; scores = [1.0]
    for m in masks[1:]:
        (dx, dy), s = best_shift(ref, upper_mask(m), 60, 90)
        shifts.append((dx, dy)); scores.append(round(float(s), 3))
    # Keep the cycle centred: remove the average shift so the set as a whole does not drift.
    mx = round(sum(s[0] for s in shifts) / n)
    # ...and stand the cycle on the ground line: the frame whose foot reaches lowest touches it.
    lowest = int(max(np.where(m.any(axis=1))[0][-1] + dy for m, (_, dy) in zip(masks, shifts)))
    my = lowest + 1 - (H - margin)
    result = Image.new('RGBA', atlas.size, (0, 0, 0, 0))
    for i, (c, (dx, dy)) in enumerate(zip(cells, shifts)):
        cell = Image.new('RGBA', (cw, H), (0, 0, 0, 0)); cell.alpha_composite(c, (0, 0))
        moved = Image.new('RGBA', (cw, H), (0, 0, 0, 0))
        moved.paste(cell, (dx - mx, dy - my), cell)
        result.alpha_composite(moved, (i * cw, 0))
    result.save(out)
    print(json.dumps({'shifts': [(dx - mx, dy - my) for dx, dy in shifts], 'overlap': scores}))

main()
