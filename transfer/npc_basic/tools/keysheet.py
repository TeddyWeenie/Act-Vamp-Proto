# Key-pose sheet (pose name + ms on top, hit column highlighted, rows FL FR BL BR) + GIFs at real ms and 3x slower.
# Also prints every frame's empty margin to the frame edge (weapon tips must not be cut).
# usage: python keysheet.py <final_dir> <keys.json> <action> <out_prefix>
import sys, os, json
from PIL import Image, ImageDraw, ImageFont
d, kj, act, out = sys.argv[1:5]
keys = json.load(open(kj, encoding="utf-8"))
DIRS = ["FL", "FR", "BL", "BR"]
fr = {(dn, i): Image.open(os.path.join(d, f"{act}_{dn}_{i:02d}.png")).convert("RGBA") for dn in DIRS for i in range(len(keys))}
W, H = next(iter(fr.values())).size

# margins
worst = None
for (dn, i), im in fr.items():
    l, t, r, b = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    m = min(l, t, W - r, H - b)
    if worst is None or m < worst[0]: worst = (m, dn, i, (l, t, W - r, H - b))
print(f"frame {W}x{H}; smallest margin {worst[0]}px at {worst[1]} key {worst[2]+1} (left,top,right,bottom={worst[3]})")

# common crop over every frame (+pad), so all cells share one scale and the foot point stays put
boxes = [im.getchannel("A").getbbox() for im in fr.values()]
pad = 24
L = max(0, min(b[0] for b in boxes) - pad); T = max(0, min(b[1] for b in boxes) - pad)
R = min(W, max(b[2] for b in boxes) + pad); B = min(H, max(b[3] for b in boxes) + pad)
cw, ch = R - L, B - T
S = 300 / max(cw, ch)
CW, CH = round(cw * S), round(ch * S)
font = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 20)
HEAD, LAB = 64, 40
sheet = Image.new("RGB", (LAB + CW * len(keys), HEAD + CH * 4), (237, 235, 232))
dr = ImageDraw.Draw(sheet)
for i, k in enumerate(keys):
    x = LAB + i * CW
    if k.get("hit"): dr.rectangle((x, HEAD, x + CW, sheet.height), fill=(246, 226, 220))
    if i: dr.line((x, HEAD, x, sheet.height), fill=(210, 208, 205))
    col = (190, 40, 40) if k.get("hit") else (40, 40, 40)
    t1 = f"{i+1} {k['name']}"; t2 = f"{k['ms']}ms" + (" · 타격" if k.get("hit") else "")
    for t, y in ((t1, 8), (t2, 34)):
        w = dr.textlength(t, font=font); dr.text((x + (CW - w) / 2, y), t, fill=col, font=font)
for r, dn in enumerate(DIRS):
    dr.text((8, HEAD + r * CH + CH / 2 - 12), dn, fill=(40, 40, 40), font=font)
    for i in range(len(keys)):
        cell = fr[(dn, i)].crop((L, T, R, B)).resize((CW, CH), Image.LANCZOS)
        sheet.paste(cell, (LAB + i * CW, HEAD + r * CH), cell)
sheet.save(out + "_sheet.png")

# GIFs: the four directions side by side, stepped at the key ms (and 3x slower)
GS = 220 / max(cw, ch); GW, GH = round(cw * GS), round(ch * GS)
frames = []
for i in range(len(keys)):
    g = Image.new("RGBA", (GW * 4, GH + 26), (237, 235, 232, 255))
    gd = ImageDraw.Draw(g)
    for c, dn in enumerate(DIRS):
        cell = fr[(dn, i)].crop((L, T, R, B)).resize((GW, GH), Image.LANCZOS)
        g.alpha_composite(cell, (c * GW, 26))
        gd.text((c * GW + 6, 4), dn, fill=(60, 60, 60), font=ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 15))
    frames.append(g.convert("RGB"))
for mul, tag in ((1, "real"), (3, "slow3x")):
    frames[0].save(f"{out}_{tag}.gif", save_all=True, append_images=frames[1:], loop=0,
                   duration=[k["ms"] * mul for k in keys], disposal=1)
print("SHEET_OK", sheet.size)
