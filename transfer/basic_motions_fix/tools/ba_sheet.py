# Before/after sheet + GIF for one motion: rows FL FR BL BR, each as "before" over "after", all frames, same crop/scale.
# usage: python ba_sheet.py <before_final_dir> <after_final_dir> <action> <n> <ms> <title> <out_prefix> [zoom_box=l,t,r,b]
# Writes <out>_ba_sheet.png and <out>_ba_real.gif (before | after, the four directions, at the game speed).
import sys, os
from PIL import Image, ImageDraw, ImageFont
bd, ad, act, n, ms, title, out = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]), sys.argv[6], sys.argv[7]
DIRS = ["FL", "FR", "BL", "BR"]
F = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 18); FB = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 24)
fr = {}
for tag, d in (("전", bd), ("후", ad)):
    for dn in DIRS:
        for i in range(n):
            fr[(tag, dn, i)] = Image.open(os.path.join(d, f"{act}_{dn}_{i:02d}.png")).convert("RGBA")
if len(sys.argv) > 8:
    L, T, R, B = [int(v) for v in sys.argv[8].split(",")]
else:
    boxes = [im.getchannel("A").getbbox() for im in fr.values()]
    L = min(b[0] for b in boxes) - 16; T = min(b[1] for b in boxes) - 16; R = max(b[2] for b in boxes) + 16; B = max(b[3] for b in boxes) + 16
cw, ch = R - L, B - T; S = 230 / max(cw, ch); CW, CH = round(cw * S), round(ch * S)
LAB, HEAD = 70, 70
sheet = Image.new("RGB", (LAB + CW * n, HEAD + CH * 8), (237, 235, 232)); dr = ImageDraw.Draw(sheet)
dr.text((10, 8), title, fill=(30, 30, 30), font=FB)
for i in range(n): dr.text((LAB + i * CW + CW // 2 - 8, 40), str(i + 1), fill=(60, 60, 60), font=F)
for r, dn in enumerate(DIRS):
    for k, tag in enumerate(("전", "후")):
        y = HEAD + (2 * r + k) * CH
        if k == 1: dr.rectangle((0, y, sheet.width, y + CH), fill=(228, 238, 228))
        dr.text((6, y + CH // 2 - 22), dn, fill=(40, 40, 40), font=F); dr.text((6, y + CH // 2), tag, fill=(160, 40, 40) if k == 0 else (30, 120, 50), font=F)
        for i in range(n):
            c = fr[(tag, dn, i)].crop((L, T, R, B)).resize((CW, CH), Image.LANCZOS)
            sheet.paste(c, (LAB + i * CW, y), c)
    dr.line((0, HEAD + (2 * r + 2) * CH, sheet.width, HEAD + (2 * r + 2) * CH), fill=(180, 178, 175), width=2)
sheet.save(out + "_ba_sheet.png")
GS = 200 / max(cw, ch); GW, GH = round(cw * GS), round(ch * GS)
frames = []
for i in range(n):
    g = Image.new("RGBA", (GW * 4, GH * 2 + 40), (237, 235, 232, 255)); gd = ImageDraw.Draw(g)
    for k, tag in enumerate(("전", "후")):
        for c, dn in enumerate(DIRS):
            cell = fr[(tag, dn, i)].crop((L, T, R, B)).resize((GW, GH), Image.LANCZOS)
            g.alpha_composite(cell, (c * GW, 20 + k * (GH + 20)))
            gd.text((c * GW + 6, k * (GH + 20)), f"{dn} {tag}", fill=(60, 60, 60), font=ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 15))
    frames.append(g.convert("RGB"))
frames[0].save(out + "_ba_real.gif", save_all=True, append_images=frames[1:], loop=0, duration=ms, disposal=1)
print("BA_OK", sheet.size)
