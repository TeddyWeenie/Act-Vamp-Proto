"""Graft only the legs of an edited sheet onto the original frames.

Usage: graft_legs.py <atlas.png> <edited grid.png> <cell width> <out.png> [hip fraction=0.62]

The atlas is one row of six cells (already registered with register.py). The
edited grid is what an image model returned when asked to recolour only the
legs of those six frames, laid out 3 x 2 on a 2048 x 1152 canvas by
leg_grid(). Image models redraw the whole picture, so this keeps every pixel
of the original above the hips and, below them, takes the edited pixels only
where either picture has trouser or boot colours. The original rapier blade
and cape are pasted back on top, so nothing but the legs changes.
"""
import json
import sys

import numpy as np
from PIL import Image

CANVAS = (2048, 1152)
MARGIN, GAP_X, GAP_Y = 32, 32, 64


def cell_origin(i, cw, ch):
    r, c = divmod(i, 3)
    return MARGIN + c * (cw + GAP_X), MARGIN + r * (ch + GAP_Y)


def leg_grid(atlas, cw):
    """The 3 x 2 sheet sent to the image model."""
    ch = atlas.height
    canvas = Image.new('RGBA', CANVAS, (0, 0, 0, 0))
    for i in range(6):
        canvas.paste(atlas.crop((i * cw, 0, (i + 1) * cw, ch)), cell_origin(i, cw, ch))
    return canvas


def hsv(a):
    rgb = a[..., :3].astype(np.float32) / 255
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    hue = np.where(mx == mn, 0, np.where(mx == r, ((g - b) / np.maximum(mx - mn, 1e-6)) % 6,
                   np.where(mx == g, (b - r) / np.maximum(mx - mn, 1e-6) + 2, (r - g) / np.maximum(mx - mn, 1e-6) + 4))) * 60
    return hue, sat, mx


def cloth(a):
    """Trousers and boots: dark, muted browns and greys."""
    _, s, v = hsv(a)
    return (a[..., 3] > 40) & (v < 0.62) & (s < 0.6)


def kept(a):
    """Original pieces that sit over the legs: the pale blade and the red cape."""
    h, s, v = hsv(a)
    blade = (s < 0.18) & (v > 0.62)
    cape = ((h < 15) | (h > 340)) & (s > 0.45) & (v > 0.35)
    return (a[..., 3] > 40) & (blade | cape)


def dilate(m, n):
    out = m.copy()
    for _ in range(n):
        p = np.pad(out, 1)
        out = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return out


def best_shift(ref, mov, reach=24):
    best, score = (0, 0), -1.0
    for dy in range(-reach, reach + 1, 2):
        for dx in range(-reach, reach + 1, 2):
            m = np.roll(np.roll(mov, dy, 0), dx, 1)
            inter = (ref & m).sum(); union = (ref | m).sum()
            if union and inter / union > score:
                best, score = (dx, dy), inter / union
    return best, score


def graft(orig, edit, hip):
    oa, ea = np.array(orig), np.array(edit)
    alpha = oa[..., 3] > 40
    ys = np.where(alpha.any(1))[0]
    top, bottom = ys[0], ys[-1]
    cut = int(top + (bottom - top) * hip)
    upper = np.zeros_like(alpha); upper[:cut] = True
    (dx, dy), iou = best_shift(alpha & upper, (ea[..., 3] > 40) & upper)
    ea = np.roll(np.roll(ea, dy, 0), dx, 1)
    below = np.zeros_like(alpha); below[cut:] = True
    take = below & dilate(cloth(oa) | cloth(ea), 6) & ~dilate(kept(oa), 2)
    # Feather the hip line over 12 rows so the seam does not show.
    w = take.astype(np.float32)
    for k in range(12):
        if cut + k < w.shape[0]:
            w[cut + k] *= (k + 1) / 13
    w = w[..., None]
    out = oa.astype(np.float32) * (1 - w) + ea.astype(np.float32) * w
    return Image.fromarray(out.round().clip(0, 255).astype(np.uint8)), {'shift': [int(dx), int(dy)], 'iou': round(float(iou), 3), 'cut': int(cut)}


def main():
    atlas = Image.open(sys.argv[1]).convert('RGBA')
    edited = Image.open(sys.argv[2]).convert('RGBA').resize(CANVAS, Image.LANCZOS)
    cw = int(sys.argv[3]); out_path = sys.argv[4]
    hip = float(sys.argv[5]) if len(sys.argv) > 5 else 0.62
    ch = atlas.height
    out = Image.new('RGBA', atlas.size, (0, 0, 0, 0)); report = []
    for i in range(6):
        x, y = cell_origin(i, cw, ch)
        cell, info = graft(atlas.crop((i * cw, 0, (i + 1) * cw, ch)), edited.crop((x, y, x + cw, y + ch)), hip)
        out.paste(cell, (i * cw, 0)); report.append(info)
    out.save(out_path)
    print(json.dumps(report))


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == '--grid':
        # graft_legs.py --grid <atlas.png> <cell width> <out.png>
        leg_grid(Image.open(sys.argv[2]).convert('RGBA'), int(sys.argv[3])).save(sys.argv[4])
    else:
        main()
