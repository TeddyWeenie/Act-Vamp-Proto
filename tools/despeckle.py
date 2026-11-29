"""despeckle.py <in.png> <out.png> [min area px]

그림 띠에서 몸과 떨어져 떠 있는 작은 조각(불티, 반짝이)을 지운다. 이런 조각이 칸 사이에 있으면
slice.py가 열을 잘못 나눈다. 지정한 넓이(기본 3000px)보다 작은 덩어리만 지우고 몸은 그대로 둔다.
"""
import sys
import numpy as np
from PIL import Image


def label(mask):
    """Connected pieces of the mask (8-neighbour by row runs). Returns a label image and each label's area."""
    parent = []

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    rows = []
    prev = []
    for y in range(mask.shape[0]):
        d = np.diff(np.concatenate(([0], mask[y].astype(np.int8), [0])))
        cur = []
        for x0, x1 in zip(np.where(d == 1)[0], np.where(d == -1)[0]):
            i = len(parent)
            parent.append(i)
            for px0, px1, pi in prev:
                if px0 <= x1 and x0 <= px1:
                    parent[find(pi)] = find(i)
            cur.append((int(x0), int(x1), i))
        rows.append(cur)
        prev = cur
    labels = np.full(mask.shape, -1, dtype=np.int32)
    area = {}
    for y, cur in enumerate(rows):
        for x0, x1, i in cur:
            r = find(i)
            labels[y, x0:x1] = r
            area[r] = area.get(r, 0) + x1 - x0
    return labels, area


def main():
    src, out = sys.argv[1], sys.argv[2]
    least = int(sys.argv[3]) if len(sys.argv) > 3 else 3000
    pixels = np.array(Image.open(src).convert('RGBA'))
    labels, area = label(pixels[..., 3] > 40)
    small = [r for r, n in area.items() if n < least]
    # 테두리의 옅은 픽셀(알파 40 이하)은 몸에 붙은 것이 아니면 함께 지운다.
    keep = np.isin(labels, [r for r in area if r not in small])
    pixels[~keep & (pixels[..., 3] <= 40), 3] = 0
    pixels[np.isin(labels, small), 3] = 0
    Image.fromarray(pixels).save(out)
    print({'pieces': len(area), 'removed': len(small)})


if __name__ == '__main__':
    main()
