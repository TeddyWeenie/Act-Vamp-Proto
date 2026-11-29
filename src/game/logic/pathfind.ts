import { isPathClear } from './route';
import type { Vec2 } from './view';

/** 길을 찾을 때 바닥을 나누는 칸의 크기와 찾는 범위. */
export interface PathGrid {
  /** 칸 한 변의 길이(월드 단위). */
  readonly cell: number;
  /** 출발점과 도착점을 감싼 상자 바깥으로 더 살펴보는 거리. 건물을 돌아가려면 이만큼 비켜 걸을 수 있어야 한다. */
  readonly margin: number;
}

export const DEFAULT_PATH_GRID: PathGrid = { cell: 0.4, margin: 8 };

/** 도착점이 계단 위일 때 이 거리 안의 빈 칸까지 가면 마지막은 곧장 걸어 들어간다. */
const LAST_STEP = 1.6;

type IsClear = (point: Readonly<Vec2>, radius: number) => boolean;

/**
 * from에서 to까지 건물과 소품을 돌아가는 길(거쳐 갈 점들, 마지막이 도착점).
 * 바닥을 칸으로 나누어 A*로 찾은 뒤, 곧장 갈 수 있는 구간은 이어 붙여 꺾이는 곳만 남긴다.
 * 곧장 갈 수 있으면 [to]다. 누른 곳이 벽 안이면 그 앞 빈자리에서 멈추고, 길이 아예 없으면 [to]를 돌려준다(걷다가 막힌 자리에서 멈춘다).
 */
export function findPath(
  from: Readonly<Vec2>,
  to: Readonly<Vec2>,
  radius: number,
  isClear: IsClear,
  /** 벽은 아니지만 머물 수는 없는 곳(계단)까지 걸어 들어갈 수 있는지. 주지 않으면 isClear와 같다. */
  isWalkable: IsClear = isClear,
  grid: PathGrid = DEFAULT_PATH_GRID,
): Vec2[] {
  const goal = { x: to.x, z: to.z };
  if (isPathClear(from, to, radius, isClear)) return [goal];

  const { cell, margin } = grid;
  const minX = Math.min(from.x, to.x) - margin;
  const minZ = Math.min(from.z, to.z) - margin;
  const cols = Math.ceil((Math.max(from.x, to.x) + margin - minX) / cell) + 1;
  const rows = Math.ceil((Math.max(from.z, to.z) + margin - minZ) / cell) + 1;
  const at = (c: number, r: number): Vec2 => ({ x: minX + c * cell, z: minZ + r * cell });
  const colOf = (x: number) => Math.min(cols - 1, Math.max(0, Math.round((x - minX) / cell)));
  const rowOf = (z: number) => Math.min(rows - 1, Math.max(0, Math.round((z - minZ) / cell)));

  // 칸이 비었는지는 필요할 때 한 번만 잰다(0 모름, 1 빔, 2 막힘).
  const known = new Uint8Array(cols * rows);
  const open = (c: number, r: number): boolean => {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return false;
    const i = r * cols + c;
    if (known[i] === 0) known[i] = isClear(at(c, r), radius) ? 1 : 2;
    return known[i] === 1;
  };

  const start = { c: colOf(from.x), r: rowOf(from.z) };
  const end = nearestOpen(colOf(to.x), rowOf(to.z), open, Math.max(cols, rows));
  if (!end) return [goal];

  const cells = aStar(start, end, cols, rows, open);
  if (!cells) return [goal];

  const points = cells.map(({ c, r }) => at(c, r));
  const endPoint = points[points.length - 1]!;
  const reachesGoal =
    Math.hypot(endPoint.x - to.x, endPoint.z - to.z) <= LAST_STEP && isWalkable(goal, radius);
  // 도착점이 계단처럼 걸어 들어갈 수 있는 곳이면 마지막은 곧장 걸어 들어가고, 벽 안이나 멀리 막힌 곳이면 빈 칸에서 멈춘다.
  if (reachesGoal) points[points.length - 1] = goal;
  return smooth(from, points, radius, isClear);
}

interface Cell {
  readonly c: number;
  readonly r: number;
}

/** (c, r)에서 가장 가까운 빈 칸. 둘레를 한 겹씩 넓혀 가며 찾고, reach겹 안에 없으면 null. */
function nearestOpen(
  c: number,
  r: number,
  open: (c: number, r: number) => boolean,
  reach: number,
): Cell | null {
  if (open(c, r)) return { c, r };
  for (let ring = 1; ring <= reach; ring++) {
    let best: Cell | null = null;
    let bestGap = Infinity;
    for (let dr = -ring; dr <= ring; dr++) {
      for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== ring) continue;
        const gap = dc * dc + dr * dr;
        if (gap < bestGap && open(c + dc, r + dr)) {
          best = { c: c + dc, r: r + dr };
          bestGap = gap;
        }
      }
    }
    if (best) return best;
  }
  return null;
}

const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** 8방향 A*. 대각선은 양옆 칸이 모두 비었을 때만 지나 모서리를 깎지 않는다. 출발 칸은 막혀 있어도 된다. */
function aStar(
  start: Cell,
  end: Cell,
  cols: number,
  rows: number,
  open: (c: number, r: number) => boolean,
): Cell[] | null {
  const size = cols * rows;
  const cost = new Float64Array(size).fill(Infinity);
  const from = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);
  const index = (c: number, r: number) => r * cols + c;
  const guess = (c: number, r: number) => Math.hypot(end.c - c, end.r - r);
  const heap = new MinHeap();
  const s = index(start.c, start.r);
  cost[s] = 0;
  heap.push(s, guess(start.c, start.r));
  const goal = index(end.c, end.r);

  while (heap.size > 0) {
    const i = heap.pop();
    if (closed[i]) continue;
    closed[i] = 1;
    if (i === goal) break;
    const c = i % cols;
    const r = (i - c) / cols;
    for (const [dc, dr] of STEPS) {
      const nc = c + dc;
      const nr = r + dr;
      if (!open(nc, nr)) continue;
      if (dc !== 0 && dr !== 0 && (!open(c + dc, r) || !open(c, r + dr))) continue;
      const j = index(nc, nr);
      const next = cost[i]! + (dc !== 0 && dr !== 0 ? Math.SQRT2 : 1);
      if (next >= cost[j]!) continue;
      cost[j] = next;
      from[j] = i;
      heap.push(j, next + guess(nc, nr));
    }
  }
  if (!closed[goal]) return null;
  const path: Cell[] = [];
  for (let i = goal; i !== -1 && i !== s; i = from[i]!) path.push({ c: i % cols, r: Math.floor(i / cols) });
  return path.reverse();
}

/** 곧장 갈 수 있는 점은 건너뛰어 꺾이는 곳만 남긴다. */
function smooth(from: Readonly<Vec2>, points: readonly Vec2[], radius: number, isClear: IsClear): Vec2[] {
  const result: Vec2[] = [];
  let anchor: Readonly<Vec2> = from;
  let i = 0;
  while (i < points.length) {
    let far = i;
    for (let j = points.length - 1; j > i; j--) {
      if (isPathClear(anchor, points[j]!, radius, isClear)) {
        far = j;
        break;
      }
    }
    result.push(points[far]!);
    anchor = points[far]!;
    i = far + 1;
  }
  return result;
}

/** 값이 작은 것부터 꺼내는 더미. */
class MinHeap {
  private readonly items: number[] = [];
  private readonly keys: number[] = [];

  get size(): number {
    return this.items.length;
  }

  push(item: number, key: number): void {
    this.items.push(item);
    this.keys.push(key);
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.keys[parent]! <= key) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): number {
    const top = this.items[0]!;
    const lastItem = this.items.pop()!;
    const lastKey = this.keys.pop()!;
    if (this.items.length > 0) {
      this.items[0] = lastItem;
      this.keys[0] = lastKey;
      let i = 0;
      for (;;) {
        const left = 2 * i + 1;
        const right = left + 1;
        let small = i;
        if (left < this.keys.length && this.keys[left]! < this.keys[small]!) small = left;
        if (right < this.keys.length && this.keys[right]! < this.keys[small]!) small = right;
        if (small === i) break;
        this.swap(i, small);
        i = small;
      }
    }
    return top;
  }

  private swap(a: number, b: number): void {
    [this.items[a], this.items[b]] = [this.items[b]!, this.items[a]!];
    [this.keys[a], this.keys[b]] = [this.keys[b]!, this.keys[a]!];
  }
}
