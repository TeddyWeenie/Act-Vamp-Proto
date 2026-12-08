# npc3d copy of art/foes_tools/cut_back.py (paths <who>/concept). # Cut the concept back view off its white background (flood fill from the border), crop to the figure.
import sys
from PIL import Image, ImageDraw
for f in sys.argv[1:]:
    im = Image.open(f"{f}/concept/view_back.png").convert("RGB"); W, H = im.size
    mask = Image.new("L", (W, H), 0); px = im.load(); mk = mask.load()
    stack = [(0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)]
    while stack:
        x, y = stack.pop()
        if not (0 <= x < W and 0 <= y < H) or mk[x, y]: continue
        r, g, b = px[x, y]
        if min(r, g, b) < 232: continue
        mk[x, y] = 255; stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    out = im.convert("RGBA"); out.putalpha(mask.point(lambda v: 255 - v))
    out = out.crop(out.getchannel("A").getbbox()); out.save(f"{f}/concept/view_back_cut.png"); print(f, out.size)
