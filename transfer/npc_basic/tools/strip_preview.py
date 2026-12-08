# Quick contact strip: rows = directions, cols = frames, cropped to the common box. usage: python strip_preview.py <final_dir> <act> <out> [dirs]
import sys, os, glob
from PIL import Image
d, act, out = sys.argv[1:4]; dirs = (sys.argv[4] if len(sys.argv) > 4 else "FR,FL,BR,BL").split(",")
dirs = [x for x in dirs if glob.glob(os.path.join(d, f"{act}_{x}_00.png"))]
n = len(glob.glob(os.path.join(d, f"{act}_{dirs[0]}_[0-9][0-9].png")))
ims = {(x, i): Image.open(os.path.join(d, f"{act}_{x}_{i:02d}.png")) for x in dirs for i in range(n)}
bb = [im.getbbox() for im in ims.values()]; L = min(b[0] for b in bb) - 10; T = min(b[1] for b in bb) - 10; R = max(b[2] for b in bb) + 10; B = max(b[3] for b in bb) + 10
c = Image.new("RGB", ((R - L) * n, (B - T) * len(dirs)), (225, 222, 218))
for (x, i), im in ims.items(): c.paste(im.crop((L, T, R, B)), (i * (R - L), dirs.index(x) * (B - T)), im.crop((L, T, R, B)))
c.save(out); print(out, c.size)
