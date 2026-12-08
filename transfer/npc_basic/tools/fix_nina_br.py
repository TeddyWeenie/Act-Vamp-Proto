# Nina's BR head: GPT drew the hat bow on the wrong (near) side in column 4 of the sheet twice. concept/br_fix.png is a
# single redraw of that head with the bow on the far side (hidden behind the crown). Cut it, scale it to the height of the
# original column-4 cut, and use it for BR neutral and BR shout (the mouth is not visible from behind).
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
im = Image.open("nina/concept/br_fix.png").convert("RGB"); w, h = im.size; f = im.copy(); mk = (255, 0, 255)
for s in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]: ImageDraw.floodfill(f, s, mk, thresh=28)
m = (np.asarray(f) != np.array(mk)).any(2); lab, n = ndimage.label(m); sz = ndimage.sum(m, lab, range(n + 1)); sz[0] = 0
keep = lab == int(np.argmax(sz))
a = Image.fromarray((keep * 255).astype("uint8")).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
rgba = im.convert("RGBA"); rgba.putalpha(a); rgba = rgba.crop(rgba.getbbox())
ref = Image.open("nina/heads/head_BR_neutral.png"); k = ref.height / rgba.height
rgba = rgba.resize((round(rgba.width * k), ref.height), Image.LANCZOS)
for e in ("neutral", "shout"): rgba.save(f"nina/heads/head_BR_{e}.png")
print("nina BR", ref.size, "->", rgba.size)
