# Packs the NPC finals into game strips and the review set (run from art/npc3d):
#   transfer/npc_basic/strips/<who>/{idle,strike}-{fr,fl,br,bl}.webp  (cells 640x776, footY 525; same crop box as
#   the companions' strips: (128,60,768,836) of the 896 render), review/<who>_<motion>_sheet.png + GIFs
#   (tools/keysheet.py), review/height_compare.png (FR idle frame 0 next to the companions' idle) and heights.txt.
import os, sys, subprocess, hashlib
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); ART = os.path.dirname(ROOT)
OUT = os.path.join(ROOT, "transfer", "npc_basic"); BOX = (128, 60, 768, 836)
WHO = ["orin", "greta", "marta", "henrik", "nina", "tobias"]
MOTIONS = {"idle": 8, "strike": 6}
def alpha_box(im): return im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
heights = []
for w in WHO:
    for mo, n in MOTIONS.items():
        src = os.path.join(ROOT, w, "render", mo, "final")
        if not os.path.isdir(src): continue
        od = os.path.join(OUT, "strips", w); os.makedirs(od, exist_ok=True)
        for d in ("FR", "FL", "BR", "BL"):
            strip = Image.new("RGBA", (640 * n, 776), (0, 0, 0, 0))
            for i in range(n):
                f = Image.open(os.path.join(src, f"{mo}_{d}_{i:02d}.png")).convert("RGBA"); assert f.size == (896, 896)
                b = alpha_box(f)
                if not (b[0] >= BOX[0] and b[1] >= BOX[1] and b[2] <= BOX[2] and b[3] <= BOX[3]): print("OUTSIDE BOX", w, mo, d, i, b)
                strip.alpha_composite(f.crop(BOX), (i * 640, 0))
            p = os.path.join(od, f"{mo}-{d.lower()}.webp"); strip.save(p, quality=90, method=6)
            print(p, os.path.getsize(p), hashlib.md5(open(p, "rb").read()).hexdigest()[:8])
        rv = os.path.join(OUT, "review"); os.makedirs(rv, exist_ok=True)
        kj = os.path.join(ROOT, w, "render", mo, "nohead", "keys.json")
        subprocess.run([sys.executable, os.path.join(HERE, "keysheet.py"), src, kj, mo, os.path.join(rv, f"{w}_{mo}")], check=True)
# height comparison: FR idle frame 0, cropped by the strip box (cell px), foot line at y=525
comp = [("Eda", os.path.join(ART, "basic_motions_fix", "eda", "idle", "final")),
        ("Lucien", os.path.join(ART, "basic_motions", "lucien", "idle", "final")),
        ("Volf", os.path.join(ART, "basic_motions_fix", "volf", "final"))]
comp += [(w.capitalize(), os.path.join(ROOT, w, "render", "idle", "final")) for w in WHO if os.path.isdir(os.path.join(ROOT, w, "render", "idle", "final"))]
cells = []
for name, d in comp:
    f = Image.open(os.path.join(d, "idle_FR_00.png")).convert("RGBA").crop(BOX); b = alpha_box(f)
    heights.append(f"{name:8s} top y={b[1]:3d} bottom y={b[3]:3d} figure height={b[3]-b[1]} px (cell 640x776, footY 525)")
    cells.append((name, f.crop((80, 0, 560, 776))))
font = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 28)
sheet = Image.new("RGBA", (480 * len(cells), 820), (232, 229, 224, 255)); dr = ImageDraw.Draw(sheet)
for i, (name, c) in enumerate(cells):
    sheet.alpha_composite(c, (i * 480, 40)); dr.text((i * 480 + 20, 4), name, fill=(40, 30, 30), font=font)
dr.line([(0, 40 + 525), (sheet.width, 40 + 525)], fill=(200, 60, 60), width=2)
sheet.convert("RGB").resize((sheet.width // 2, sheet.height // 2)).save(os.path.join(OUT, "review", "height_compare.png"))
open(os.path.join(OUT, "review", "heights.txt"), "w", encoding="utf-8").write("\n".join(heights) + "\n"); print("\n".join(heights))
