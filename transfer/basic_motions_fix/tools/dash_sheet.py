# Dash key-pose sheet + GIFs, each direction followed by the attack's first cell (the landing).
# usage: python dash_sheet.py <dash_final_dir> <keys.json> <hold_index> <attack_cells_dir|strip:<dir with <act>-<dir>.webp>> <attack_act> <title> <out_prefix>
#   attack cells: either 896px renders <act>_<DIR>_00.png, or "strip:<dir>" = game strips (cell 0 is taken).
# Sheet: rows FL FR BL BR, columns = keys (number, name, ms; the held flight key is marked) + "착지 = 공격 1칸".
# GIF (<out>_real.gif): keys once at their ms, flight key held HOLD_MS (stands for the travel time), then the attack cell.
import sys, os, json
from PIL import Image, ImageDraw, ImageFont
fd, kj, hold, ad, aact, title, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4], sys.argv[5], sys.argv[6], sys.argv[7]
HOLD_MS = int(os.environ.get("HOLD_MS", "400")); LAND_MS = int(os.environ.get("LAND_MS", "300"))
keys = json.load(open(kj, encoding="utf-8")); n = len(keys)
DIRS = ["FL", "FR", "BL", "BR"]; BOX = (128, 60, 768, 836)   # game-strip cell (640x776), foot line at y 525
def attack_cell(d):
    if ad.startswith("strip:"):
        s = Image.open(os.path.join(ad[6:], f"{aact}-{d.lower()}.webp")).convert("RGBA"); return s.crop((0, 0, 640, 776))
    return Image.open(os.path.join(ad, f"{aact}_{d}_00.png")).convert("RGBA").crop(BOX)
import re
ground = {}   # key 1 sole height per direction: lowest opaque pixel within 45px of the toe/foot bones (weapon tips ignored)
for line in open(os.path.join(os.path.dirname(fd.rstrip("/\\")), "nohead", "feet.txt"), encoding="utf-8", errors="ignore"):
    m = line.split()
    if len(m) < 3 or m[0] != "dash" or m[2] != "0": continue
    xs = [int(v) - BOX[0] for v in re.findall(r"(?:L_Foot|R_Foot|L_ToeBase|R_ToeBase)=\((\d+),", line)]
    a = Image.open(os.path.join(fd, f"dash_{m[1]}_00.png")).getchannel("A").crop(BOX).point(lambda v: 255 if v > 8 else 0)
    ground[m[1]] = a.crop((max(0, min(xs) - 45), 0, min(640, max(xs) + 45), 776)).getbbox()[3]
cells = {(d, i): Image.open(os.path.join(fd, f"dash_{d}_{i:02d}.png")).convert("RGBA").crop(BOX) for d in DIRS for i in range(n)}
for d in DIRS: cells[(d, n)] = attack_cell(d)
boxes = [c.getchannel("A").getbbox() for c in cells.values()]
L = max(0, min(b[0] for b in boxes) - 20); T = max(0, min(b[1] for b in boxes) - 20)
R = min(640, max(b[2] for b in boxes) + 20); B = min(776, max(b[3] for b in boxes) + 20)
cw, ch = R - L, B - T; S = 260 / max(cw, ch); CW, CH = round(cw * S), round(ch * S)
F = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 19); FS = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 15)
FB = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 23)
LAB, HEAD = 44, 118
sheet = Image.new("RGB", (LAB + CW * (n + 1), HEAD + CH * 4 + 30), (237, 235, 232)); dr = ImageDraw.Draw(sheet)
dr.text((10, 6), title, fill=(30, 30, 30), font=FB)
for i in range(n + 1):
    x = LAB + i * CW
    if i == hold: dr.rectangle((x, HEAD - 78, x + CW, HEAD + CH * 4), fill=(226, 236, 246))
    if i == n: dr.rectangle((x, HEAD - 78, x + CW, HEAD + CH * 4), fill=(244, 232, 222))
    if i: dr.line((x, HEAD - 78, x, HEAD + CH * 4), fill=(205, 203, 200))
    if i < n:
        k = keys[i]; lines = [f"{i + 1} {k['name']}", f"{k['ms']}ms" if i != hold else f"{k['ms']}ms~ 유지", "대상에 닿을 때까지" if i == hold else ""]
    else:
        lines = ["착지 = 공격 1칸", f"({aact} 1번 칸)", ""]
    for t, y, f in zip(lines, (HEAD - 74, HEAD - 48, HEAD - 24), (F, F, FS)):
        if t: w = dr.textlength(t, font=f); dr.text((x + (CW - w) / 2, y), t, fill=(30, 60, 120) if i == hold else (40, 40, 40), font=f)
for r, d in enumerate(DIRS):
    y = HEAD + r * CH
    dr.text((8, y + CH // 2 - 12), d, fill=(40, 40, 40), font=F)
    sole = ground[d]
    fy = y + round((sole - T) * S); dr.line((LAB, fy, sheet.width, fy), fill=(200, 170, 150), width=1)
    for i in range(n + 1):
        c = cells[(d, i)].crop((L, T, R, B)).resize((CW, CH), Image.LANCZOS); sheet.paste(c, (LAB + i * CW, y), c)
dr.text((LAB, HEAD + CH * 4 + 6), "가는 선 = 1번(전투 대기) 발바닥 높이 = 땅. 게임: 1~4번을 한 번 재생 → 5번(날기)에 멈춘 채 이동 → 닿으면 공격 1번 칸부터.",
        fill=(90, 90, 90), font=FS)
sheet.save(out + "_sheet.png")
GS = 210 / max(cw, ch); GW, GH = round(cw * GS), round(ch * GS)
frames, durs = [], []
for i in range(n + 1):
    g = Image.new("RGBA", (GW * 4, GH + 26), (237, 235, 232, 255)); gd = ImageDraw.Draw(g)
    lab = keys[i]["name"] if i < n else "공격 1칸"
    for c, d in enumerate(DIRS):
        cell = cells[(d, i)].crop((L, T, R, B)).resize((GW, GH), Image.LANCZOS); g.alpha_composite(cell, (c * GW, 26))
        gd.text((c * GW + 6, 4), f"{d}  {i + 1 if i < n else ''} {lab}", fill=(60, 60, 60), font=FS)
    frames.append(g.convert("RGB")); durs.append(HOLD_MS if i == hold else LAND_MS if i == n else keys[i]["ms"])
frames[0].save(out + "_real.gif", save_all=True, append_images=frames[1:], loop=0, duration=durs, disposal=1)
frames[0].save(out + "_slow3x.gif", save_all=True, append_images=frames[1:], loop=0, duration=[v * 3 for v in durs], disposal=1)
print("DASH_SHEET_OK", sheet.size, "gif ms", durs)
