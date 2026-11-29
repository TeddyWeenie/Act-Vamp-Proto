import { describe, expect, it } from 'vitest';
import { findPath } from '../src/game/logic/pathfind';
import { isPathClear } from '../src/game/logic/route';
import { CollisionMap } from '../src/game/systems/CollisionMap';

const BOUNDS = { minX: -12, maxX: 12, minZ: -12, maxZ: 12 };
const RADIUS = 0.45;

function map(...boxes: { minX: number; maxX: number; minZ: number; maxZ: number }[]) {
  const collisions = new CollisionMap(BOUNDS);
  for (const footprint of boxes) collisions.add({ footprint });
  return (point: { x: number; z: number }, radius: number) => collisions.isClear(point, radius);
}

describe('클릭 이동의 길 찾기', () => {
  it('막힌 것이 없으면 곧장 간다', () => {
    expect(findPath({ x: 0, z: 0 }, { x: 5, z: 3 }, RADIUS, map())).toEqual([{ x: 5, z: 3 }]);
  });

  it('건물 뒤로 가는 길은 건물을 돌아가고, 모든 구간이 막히지 않는다', () => {
    const isClear = map({ minX: -3, maxX: 3, minZ: -1, maxZ: 1 });
    const from = { x: 0, z: -4 };
    const to = { x: 0, z: 4 };
    const path = findPath(from, to, RADIUS, isClear);
    expect(path.length).toBeGreaterThan(1);
    expect(path.at(-1)).toEqual(to);
    let prev = from;
    for (const point of path) {
      expect(isPathClear(prev, point, RADIUS, isClear)).toBe(true);
      prev = point;
    }
  });

  it('ㄷ자로 막힌 안쪽에서도 입구를 찾아 나온다', () => {
    // 위·왼쪽·오른쪽이 막히고 아래만 열린 방.
    const isClear = map(
      { minX: -3, maxX: 3, minZ: 2, maxZ: 3 },
      { minX: -3, maxX: -2, minZ: -3, maxZ: 3 },
      { minX: 2, maxX: 3, minZ: -3, maxZ: 3 },
    );
    const path = findPath({ x: 0, z: 0 }, { x: 0, z: 6 }, RADIUS, isClear);
    // 먼저 아래(입구) 쪽으로 나간다.
    expect(path[0]!.z).toBeLessThan(-2.5);
    expect(path.at(-1)).toEqual({ x: 0, z: 6 });
  });

  it('건물 한가운데를 누르면 그 앞 빈자리에서 멈춘다', () => {
    const isClear = map({ minX: -3, maxX: 3, minZ: -3, maxZ: 3 });
    const path = findPath({ x: 0, z: -8 }, { x: 0, z: 0 }, RADIUS, isClear);
    const end = path.at(-1)!;
    expect(isClear(end, RADIUS)).toBe(true);
    expect(end.z).toBeLessThan(-3);
  });

  it('벽 바로 안쪽을 눌러도 벽으로 밀고 들어가지 않고, 계단처럼 걸어 들어갈 수 있는 곳이면 끝까지 간다', () => {
    const isClear = map({ minX: -3, maxX: 3, minZ: -3, maxZ: 3 });
    const wall = findPath({ x: 0, z: -8 }, { x: 0, z: -2.8 }, RADIUS, isClear);
    expect(isClear(wall.at(-1)!, RADIUS)).toBe(true);
    // 벽 앞 1m 안쪽은 설 수는 없지만(계단) 걸어 들어갈 수 있는 곳으로 친다.
    const step = (point: { x: number; z: number }) => point.z < -3;
    const stairs = findPath(
      { x: 6, z: -8 },
      { x: 0, z: -3.2 },
      RADIUS,
      (p, r) => isClear(p, r) && p.z < -4.2,
      step,
    );
    expect(stairs.at(-1)).toEqual({ x: 0, z: -3.2 });
  });
});
