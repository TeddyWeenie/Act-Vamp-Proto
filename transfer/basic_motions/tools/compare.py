# Attack first cell vs basic-motion first cell, four directions, same scale, with numbers:
# height/width of the figure (px), top of head above the foot line, outline share (dark px / figure px), mean colour.
# usage: python compare.py <attack_final_dir> <attack_act> <motion_final_dir> <motion_act> <title> <out.png>
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFont
ad, aa, md, ma, title, out = sys.argv[1:7]
F = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 17); FB = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 22)
def stats(im):
    a = np.array(im); al = a[:, :, 3] > 8
    ys, xs = np.nonzero(al); rgb = a[al][:, :3].astype(float)
    dark = (rgb.max(1) < 60).mean()
    return dict(h=int(ys.max() - ys.min() + 1), w=int(xs.max() - xs.min() + 1), top=int(ys.min()), bot=int(ys.max()),
                line=dark, col=rgb.mean(0))
DIRS = ["FL", "FR", "BL", "BR"]; CW, CH = 330, 400
img = Image.new("RGB", (CW * 8, CH + 150), (237, 235, 232)); dr = ImageDraw.Draw(img)
dr.text((10, 6), title, fill=(30, 30, 30), font=FB)
rows = []
for c, d in enumerate(DIRS):
    A = Image.open(os.path.join(ad, f"{aa}_{d}_00.png")).convert("RGBA"); M = Image.open(os.path.join(md, f"{ma}_{d}_00.png")).convert("RGBA")
    sa, sm = stats(A), stats(M)
    box = (128, 60, 768, 836)   # game-strip cell
    for k, (im, s, lab) in enumerate(((A, sa, f"{aa} 1"), (M, sm, f"{ma} 1"))):
        cell = im.crop(box); cell = cell.resize((round(640 * CH / 776), CH), Image.LANCZOS)
        x = (2 * c + k) * CW; img.paste(cell, (x + (CW - cell.width) // 2, 40), cell)
        dr.text((x + 8, 40), f"{d} · {lab}", fill=(40, 40, 40), font=F)
        dr.text((x + 8, CH + 46), f"키 {s['h']}px  폭 {s['w']}px", fill=(40, 40, 40), font=F)
        dr.text((x + 8, CH + 68), f"발밑→머리끝 {s['bot'] - s['top']}px", fill=(40, 40, 40), font=F)
        dr.text((x + 8, CH + 90), f"선 비율 {s['line']*100:.1f}%", fill=(40, 40, 40), font=F)
        cc = tuple(int(v) for v in s['col']); dr.rectangle((x + 8, CH + 114, x + 30, CH + 136), fill=cc)
        dr.text((x + 36, CH + 114), f"평균색 {cc}", fill=(40, 40, 40), font=F)
    rows.append((d, sa['h'], sm['h'], sm['h'] - sa['h'], sa['line'] * 100, sm['line'] * 100, float(np.abs(sa['col'] - sm['col']).max())))
img.save(out)
for r in rows: print("CMP %s attack_h %d motion_h %d diff %+d line %.1f%%->%.1f%% colour_maxdiff %.1f" % r)
