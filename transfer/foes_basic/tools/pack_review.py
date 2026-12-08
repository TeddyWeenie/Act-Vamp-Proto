# Pack foe basic-motion renders into game strips (same crop box = same cell size and footY as the attack strips,
# art/foes_tools/pack_foe.py rule) and make review pictures:
#   review/<foe>_<motion>_sheet.png  rows FR FL BR BL, one column per key (+ attack key 0 at the end, grey line = ground)
#   review/<foe>_<motion>.gif        the four directions side by side at real ms (dash: flight held 400 ms, then attack key 0)
#   review/<foe>_vs_attack.png       combat-idle 0, dash 0 and the attack strip's first cell, per direction
# usage: python pack_review.py <foe> [motions]
import sys, os, json, hashlib
from PIL import Image, ImageDraw
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
FOES = {  # attack name, crop box (from the attack strips), attack strip frames
    "sentinel":   ("punch", (128, 60, 768, 836), 6),
    "warden":     ("spear", (64, 0, 832, 776), 7),
    "bellkeeper": ("slam", (246, 192, 1366, 1440), 7),
    "echo":       ("claw", (108, 60, 788, 836), 6),
}
NAMES = {"idle": "idle", "walk": "walk", "combat": "combat-idle", "dash": "dash"}
DIRS = ("FR", "FL", "BR", "BL")
foe = sys.argv[1]; motions = sys.argv[2:] or ["idle", "walk", "combat", "dash"]
atk, box, atkn = FOES[foe]; cw, ch = box[2] - box[0], box[3] - box[1]
src = os.path.join(ART, "foes_basic", foe); stripdir = os.path.join(ART, "foes_basic", "strips", foe); rev = os.path.join(ART, "foes_basic", "review")
os.makedirs(stripdir, exist_ok=True); os.makedirs(rev, exist_ok=True)
gnd = {}
for line in open(os.path.join(ART, f"{foe}3d", "render_keys", "feet.txt")):
    p = line.split(); g = p[3].split("=")[1].strip("()").split(","); gnd = (int(g[0]) - box[0], int(g[1]) - box[1])
atk_cell = {d: Image.open(os.path.join(ART, "game_strips", foe, f"attack-{d.lower()}.webp")).convert("RGBA").crop((0, 0, cw, ch)) for d in DIRS}
info = {}
for m in motions:
    name = NAMES[m]; d0 = os.path.join(src, m); keys = json.load(open(os.path.join(d0, "keys.json"), encoding="utf-8")); n = len(keys)
    cells = {}
    for d in DIRS:
        strip = Image.new("RGBA", (cw * n, ch), (0, 0, 0, 0)); cells[d] = []
        for i in range(n):
            f = Image.open(os.path.join(d0, f"{name}_{d}_{i:02d}.png")).convert("RGBA")
            b = f.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
            if not (b[0] >= box[0] and b[1] >= box[1] and b[2] <= box[2] and b[3] <= box[3]): print("OUTSIDE BOX", foe, name, d, i, b, box)
            c = f.crop(box); cells[d].append(c); strip.alpha_composite(c, (i * cw, 0))
        p = os.path.join(stripdir, f"{name}-{d.lower()}.webp"); strip.save(p, quality=90, method=6)
        print(p, strip.size, os.path.getsize(p), hashlib.md5(open(p, "rb").read()).hexdigest()[:10])
    info[name] = dict(frames=n, ms=[k["ms"] for k in keys])
    # sheet
    sc = 0.5 if cw > 900 else 0.6; tw, th = round(cw * sc), round(ch * sc)
    sheet = Image.new("RGBA", (tw * (n + 1) + 20, th * 4 + 30), (225, 222, 215, 255)); dr = ImageDraw.Draw(sheet)
    for r, d in enumerate(DIRS):
        for i, c in enumerate(cells[d] + [atk_cell[d]]):
            x = i * tw + (20 if i == n else 0); y = 30 + r * th
            if i == n: sheet.paste((205, 195, 195, 255), (x, y, x + tw, y + th))
            dr.line((x, y + gnd[1] * sc, x + tw, y + gnd[1] * sc), fill=(150, 150, 150, 255))
            sheet.alpha_composite(c.resize((tw, th), Image.LANCZOS), (x, y))
        dr.text((4, 32 + r * th), d, fill=(0, 0, 0, 255))
    for i, k in enumerate(keys): dr.text((i * tw + 4, 8), f"{i} {k['name']} {k['ms']}ms", fill=(0, 0, 0, 255))
    dr.text((n * tw + 24, 8), f"attack key 0", fill=(120, 0, 0, 255))
    sheet.save(os.path.join(rev, f"{foe}_{name}_sheet.png"))
    # gif (4 dirs side by side)
    gs = 0.4 if cw > 900 else 0.5; gw, gh = round(cw * gs), round(ch * gs)
    seq = [(i, k["ms"]) for i, k in enumerate(keys)]
    if m == "dash": seq = seq[:-1] + [(n - 1, 400), ("atk", 300)]
    frames, durs = [], []
    for loop in range(1 if m == "dash" else 2):
        for i, ms in seq:
            fr = Image.new("RGBA", (gw * 4, gh), (225, 222, 215, 255))
            for j, d in enumerate(DIRS):
                c = atk_cell[d] if i == "atk" else cells[d][i]
                fr.alpha_composite(c.resize((gw, gh), Image.LANCZOS), (j * gw, 0))
            frames.append(fr.convert("P", palette=Image.ADAPTIVE)); durs.append(ms)
    frames[0].save(os.path.join(rev, f"{foe}_{name}.gif"), save_all=True, append_images=frames[1:], duration=durs, loop=0, disposal=2)
# compare: combat-idle 0 / dash 0 / attack cell 0
if all(os.path.isdir(os.path.join(src, m)) for m in ("combat", "dash")):
    sc = 0.5 if cw > 900 else 0.6; tw, th = round(cw * sc), round(ch * sc)
    im = Image.new("RGBA", (tw * 3, th * 4 + 24), (225, 222, 215, 255)); dr = ImageDraw.Draw(im)
    for c_, t in enumerate(("combat-idle 0", "dash 0", "attack 0 (strip)")): dr.text((c_ * tw + 4, 6), t, fill=(0, 0, 0, 255))
    for r, d in enumerate(DIRS):
        for c_, c in enumerate((Image.open(os.path.join(src, "combat", f"combat-idle_{d}_00.png")).convert("RGBA").crop(box),
                                 Image.open(os.path.join(src, "dash", f"dash_{d}_00.png")).convert("RGBA").crop(box), atk_cell[d])):
            im.alpha_composite(c.resize((tw, th), Image.LANCZOS), (c_ * tw, 24 + r * th))
        dr.text((4, 26 + r * th), d, fill=(0, 0, 0, 255))
    im.save(os.path.join(rev, f"{foe}_vs_attack.png"))
json.dump(info, open(os.path.join(stripdir, "frames.json"), "w"), indent=1)
