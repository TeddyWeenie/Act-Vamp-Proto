# Comparison sheet + GIF for one motion across several versions: per direction (FL FR BL BR) one row per version, all frames.
# usage: python cmp_sheet.py <action> <n> <ms> <title> <out_prefix> <label1>=<final_dir1> <label2>=<final_dir2> ... [--zoom=DIR]
# Writes <out>_sheet.png and <out>_real.gif (versions as rows, the four directions as columns, at the game speed).
# --zoom=BR also writes <out>_<DIR>_zoom.png: that direction only, every frame twice as large, one row per version.
import sys, os
from PIL import Image, ImageDraw, ImageFont
act, n, ms, title, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5]
zoom = [a.split("=", 1)[1] for a in sys.argv[6:] if a.startswith("--zoom=")]
vers = [a.split("=", 1) for a in sys.argv[6:] if not a.startswith("--")]
DIRS = ["FL", "FR", "BL", "BR"]
FN = "C:/Windows/Fonts/malgun.ttf"
F = ImageFont.truetype(FN, 18); FB = ImageFont.truetype(FN, 24); FS = ImageFont.truetype(FN, 15)
COL = [(160, 40, 40), (170, 110, 20), (30, 120, 50), (40, 70, 160)]
BG = [None, (240, 233, 222), (228, 238, 228), (226, 232, 242)]
fr = {}
for tag, d in vers:
    for dn in DIRS:
        for i in range(n):
            fr[(tag, dn, i)] = Image.open(os.path.join(d, f"{act}_{dn}_{i:02d}.png")).convert("RGBA")
boxes = [im.getchannel("A").getbbox() for im in fr.values()]
L = min(b[0] for b in boxes) - 16; T = min(b[1] for b in boxes) - 16; R = max(b[2] for b in boxes) + 16; B = max(b[3] for b in boxes) + 16
cw, ch = R - L, B - T
V = len(vers)

def sheet_for(dirs, size, path):
    S = size / max(cw, ch); CW, CH = round(cw * S), round(ch * S)
    LAB, HEAD = 120, 70
    sh = Image.new("RGB", (LAB + CW * n, HEAD + CH * V * len(dirs)), (237, 235, 232)); dr = ImageDraw.Draw(sh)
    dr.text((10, 8), title, fill=(30, 30, 30), font=FB)
    for i in range(n): dr.text((LAB + i * CW + CW // 2 - 8, 40), str(i + 1), fill=(60, 60, 60), font=F)
    for r, dn in enumerate(dirs):
        for k, (tag, _) in enumerate(vers):
            y = HEAD + (V * r + k) * CH
            if BG[k % 4]: dr.rectangle((0, y, sh.width, y + CH), fill=BG[k % 4])
            dr.text((6, y + CH // 2 - 22), dn, fill=(40, 40, 40), font=F)
            dr.text((6, y + CH // 2), tag, fill=COL[k % 4], font=F)
            for i in range(n):
                c = fr[(tag, dn, i)].crop((L, T, R, B)).resize((CW, CH), Image.LANCZOS)
                sh.paste(c, (LAB + i * CW, y), c)
        dr.line((0, HEAD + V * (r + 1) * CH, sh.width, HEAD + V * (r + 1) * CH), fill=(180, 178, 175), width=2)
    sh.save(path)
    return sh.size

print("SHEET", sheet_for(DIRS, 230, out + "_sheet.png"))
for dn in zoom: print("ZOOM", sheet_for([dn], 460, f"{out}_{dn}_zoom.png"))
GS = 200 / max(cw, ch); GW, GH = round(cw * GS), round(ch * GS)
frames = []
for i in range(n):
    g = Image.new("RGBA", (GW * 4, (GH + 20) * V), (237, 235, 232, 255)); gd = ImageDraw.Draw(g)
    for k, (tag, _) in enumerate(vers):
        for c, dn in enumerate(DIRS):
            cell = fr[(tag, dn, i)].crop((L, T, R, B)).resize((GW, GH), Image.LANCZOS)
            g.alpha_composite(cell, (c * GW, 20 + k * (GH + 20)))
            gd.text((c * GW + 6, k * (GH + 20)), f"{dn} {tag}", fill=COL[k % 4], font=FS)
    frames.append(g.convert("RGB"))
frames[0].save(out + "_real.gif", save_all=True, append_images=frames[1:], loop=0, duration=ms, disposal=1)
print("GIF_OK", frames[0].size)
