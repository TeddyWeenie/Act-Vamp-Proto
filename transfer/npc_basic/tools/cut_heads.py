# Cuts a 4x2 head sheet (cols FL FR BL BR, rows neutral/shout) into transparent PNGs.
# Like volf3d cut_heads.py, but each cell is widened by PAD px and only the largest blob is kept,
# so a head that crosses the W/4 grid line is neither clipped nor polluted by its neighbour.
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
src, out = sys.argv[1], sys.argv[2]; PAD = 40
im = Image.open(src).convert("RGB"); W, H = im.size
cw, ch = W // 4, H // 2
for r, rn in enumerate(["neutral", "shout"]):
    for c, cn in enumerate(["FL", "FR", "BL", "BR"]):
        box = (max(0, c*cw-PAD), r*ch, min(W, (c+1)*cw+PAD), (r+1)*ch)
        cell = im.crop(box); w, h = cell.size
        marker = (255, 0, 255); f = cell.copy()
        for seed in [(0,0),(w-1,0),(0,h-1),(w-1,h-1),(w//2,0),(w//2,h-1),(0,h//2),(w-1,h//2)]:
            if f.getpixel(seed) != marker: ImageDraw.floodfill(f, seed, marker, thresh=28)
        m = (np.asarray(f) != np.array(marker)).any(2)
        lab, n = ndimage.label(m); sizes = ndimage.sum(m, lab, range(n+1)); sizes[0] = 0
        # keep the blob closest to the cell centre among big ones
        cands = [k for k in range(1, n+1) if sizes[k] > 0.15 * sizes.max()]
        cx = (c*cw + cw/2) - box[0]
        def dist(k):
            ys, xs = np.where(lab == k); return abs(xs.mean() - cx)
        k = min(cands, key=dist)
        keep = lab == k
        # small detached bits (earring) near the kept blob
        grown = ndimage.binary_dilation(keep, iterations=12)
        for j in range(1, n+1):
            if j != k and sizes[j] < 0.05 * sizes[k] and (grown & (lab == j)).any():
                xs = np.where(lab == j)[1]
                gx = xs.mean() + box[0]  # neighbour slivers sit outside this column's own W/4 band
                if xs.min() > 0 and xs.max() < w - 1 and c*cw + 10 < gx < (c+1)*cw - 10: keep |= lab == j
        # thin bridges can join a neighbour sliver to the head; re-split after the erode and drop out-of-band bits
        er = ndimage.binary_erosion(keep, iterations=2); l2, n2 = ndimage.label(er)
        if n2 > 1:
            s2 = ndimage.sum(er, l2, range(n2+1)); main = int(np.argmax(s2[1:])) + 1
            for j in range(1, n2+1):
                if j == main: continue
                xs = np.where(l2 == j)[1]; gx = xs.mean() + box[0]
                if not (c*cw + 10 < gx < (c+1)*cw - 10):
                    keep &= ~ndimage.binary_dilation(l2 == j, iterations=3)
        alpha = Image.fromarray((keep*255).astype("uint8")).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
        al = np.asarray(alpha).copy(); l3, n3 = ndimage.label(al > 0)
        s3 = ndimage.sum(al > 0, l3, range(n3+1)); main = int(np.argmax(s3[1:])) + 1
        for j in range(1, n3+1):
            if j == main: continue
            gx = np.where(l3 == j)[1].mean() + box[0]
            if not (c*cw + 10 < gx < (c+1)*cw - 10): al[l3 == j] = 0
        alpha = Image.fromarray(al)
        rgba = cell.convert("RGBA"); rgba.putalpha(alpha); rgba = rgba.crop(rgba.getbbox())
        rgba.save(f"{out}/head_{cn}_{rn}.png"); print(cn, rn, rgba.size)
