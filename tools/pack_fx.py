"""이펙트 원본(3열×2행)을 게임용 3×2 webp로 만든다. pack.py와 달리 칸 경계를 1/3 자리에 고정하지 않고,
줄마다 그림이 없는 틈(가장 빈 세로줄)을 찾아 칸을 나눈다. 칸마다 같은 크기(가로의 1/3 정사각)로 잘라
크기가 장면마다 달라지지 않게 하고, 칸 밖으로 넘친 이웃 장면 조각은 지운다.
쓰는 법: python3 pack2.py <raw 폴더> <출력 폴더> [칸 크기=512]"""
import sys, os, glob
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
cell = int(sys.argv[3]) if len(sys.argv) > 3 else 512
os.makedirs(dst, exist_ok=True)

def gutter(profile, expected, span):
    lo, hi = int(expected - span), int(expected + span)
    return lo + int(np.argmin(profile[lo:hi]))

for f in sorted(glob.glob(os.path.join(src, '*.png'))):
    im = Image.open(f).convert('RGBA')
    arr = np.array(im)
    alpha = arr[:, :, 3]
    H, W = alpha.shape
    solid = alpha > 40
    mid = gutter(solid.sum(1), H / 2, H * 0.1)
    rows = [(0, mid), (mid, H)]
    side = W // 3
    out = Image.new('RGBA', (cell * 3, cell * 2), (0, 0, 0, 0))
    for r, (top, bottom) in enumerate(rows):
        band = solid[top:bottom].sum(0)
        cuts = [0, gutter(band, W / 3, W * 0.1), gutter(band, 2 * W / 3, W * 0.1), W]
        for c in range(3):
            left, right = cuts[c], cuts[c + 1]
            # 이 칸의 영역만 남기고 정사각 side 크기로, 영역 가운데를 중심으로 자른다.
            piece = np.zeros_like(arr)
            piece[top:bottom, left:right] = arr[top:bottom, left:right]
            cx, cy = (left + right) // 2, (top + bottom) // 2
            box = (cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side)
            sq = Image.fromarray(piece).crop(box).resize((cell - 8, cell - 8), Image.LANCZOS)
            a = sq.getchannel('A').point(lambda v: 0 if v < 8 else v)
            sq.putalpha(a)
            out.paste(sq, (c * cell + 4, r * cell + 4))
    name = os.path.splitext(os.path.basename(f))[0]
    out.save(os.path.join(dst, name + '.webp'), 'WEBP', quality=88, method=6)
    print(name, os.path.getsize(os.path.join(dst, name + '.webp')) // 1024, 'KB', 'rows', rows, flush=True)
