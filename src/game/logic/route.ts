import type { Vec2 } from './view';

/** 길이 비었는지 살필 때 점을 찍는 간격(월드 단위). */
const SAMPLE_STEP = 0.2;
/** 곧장 못 가면 길 가운데에서 옆으로 이만큼씩 비켜 돌아갈 자리를 찾아본다. */
const DETOURS = [0.8, 1.6, 2.4, 3.2];

/** 반지름 radius인 발밑 원이 a에서 b까지 곧장 지나갈 수 있는지. */
export function isPathClear(
  a: Readonly<Vec2>,
  b: Readonly<Vec2>,
  radius: number,
  isClear: (point: Readonly<Vec2>, radius: number) => boolean,
): boolean {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(1, Math.ceil(length / SAMPLE_STEP));
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    if (!isClear({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }, radius)) return false;
  }
  return true;
}

/**
 * from에서 to까지 건물·나무·소품에 부딪히지 않고 갈 길. 곧장 갈 수 있으면 [to]이고,
 * 아니면 가운데에서 옆으로 비켜선 자리 하나를 거쳐 가는 [비켜선 자리, to]다.
 * 그래도 길이 없으면 [to]를 돌려주어, 걷다가 막힌 자리에서 멈추게 한다(캐릭터는 벽을 뚫지 않는다).
 */
export function planRoute(
  from: Readonly<Vec2>,
  to: Readonly<Vec2>,
  radius: number,
  isClear: (point: Readonly<Vec2>, radius: number) => boolean,
): Vec2[] {
  const goal = { x: to.x, z: to.z };
  if (isPathClear(from, to, radius, isClear)) return [goal];
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  if (length === 0) return [goal];
  const side = { x: -(to.z - from.z) / length, z: (to.x - from.x) / length };
  const mid = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
  for (const detour of DETOURS) {
    for (const sign of [1, -1]) {
      const via = { x: mid.x + side.x * detour * sign, z: mid.z + side.z * detour * sign };
      if (isPathClear(from, via, radius, isClear) && isPathClear(via, to, radius, isClear))
        return [via, goal];
    }
  }
  return [goal];
}
