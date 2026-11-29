import { describe, expect, it } from 'vitest';
import { burstFor, weighHit } from '../src/game/battle/Impact';
import { FollowRoute } from '../src/game/control/FollowRoute';
import { GoTo } from '../src/game/control/GoTo';
import { Recoil } from '../src/game/logic/recoil';
import { isPathClear, planRoute } from '../src/game/logic/route';
import { HitStop } from '../src/game/systems/HitStop';

describe('맞은 무게', () => {
  it('배리어를 깨거나 쓰러뜨리면 센 타격, 하나도 안 들어가면 스친 타격이다', () => {
    expect(weighHit({ hp: 0, bp: 30, broken: true, felled: false })).toBe('heavy');
    expect(weighHit({ hp: 20, bp: 0, broken: false, felled: true })).toBe('heavy');
    expect(weighHit({ hp: 0, bp: 0, broken: false, felled: false })).toBe('glance');
    expect(weighHit({ hp: 12, bp: 0, broken: false, felled: false })).toBe('solid');
  });

  it('배리어가 깨지면 유리 조각, 몸에 들어가면 종이 조각, 배리어에만 맞으면 푸른 조각이 튄다', () => {
    expect(burstFor({ hp: 5, bp: 10, broken: true, felled: false })).toBe('shatter');
    expect(burstFor({ hp: 5, bp: 10, broken: false, felled: false })).toBe('flesh');
    expect(burstFor({ hp: 0, bp: 10, broken: false, felled: false })).toBe('barrier');
    expect(burstFor({ hp: 0, bp: 0, broken: false, felled: false })).toBe('guard');
  });
});

describe('넉백', () => {
  it('빠르게 밀렸다가 천천히 제자리로 돌아오고, 흔들림도 끝나면 정확히 0이다', () => {
    const recoil = new Recoil();
    expect(recoil.offset).toEqual({ x: 0, z: 0 });
    expect(recoil.tilt).toBe(0);
    recoil.push({ x: 2, z: 0 }, 0.5);
    recoil.update(0.07);
    expect(recoil.offset.x).toBeCloseTo(0.5, 5);
    expect(recoil.tilt).not.toBe(0);
    recoil.update(0.16);
    expect(recoil.offset.x).toBeGreaterThan(0);
    expect(recoil.offset.x).toBeLessThan(0.5);
    recoil.update(1);
    expect(recoil.offset.x).toBe(0);
    expect(recoil.tilt).toBe(0);
  });

  it('오른쪽으로 밀리면 머리가 오른쪽으로 젖혀진다(회전이 음수)', () => {
    const recoil = new Recoil();
    recoil.push({ x: 1, z: 0 }, 0.3);
    expect(recoil.tilt).toBeLessThan(0);
    recoil.push({ x: -1, z: 0 }, 0.3);
    expect(recoil.tilt).toBeGreaterThan(0);
  });
});

describe('히트 스톱', () => {
  it('멈춘 동안 감싼 것에는 시간이 흐르지 않고, 겹쳐 멈추면 가장 긴 것만 지킨다', () => {
    const seen: number[] = [];
    const stop = new HitStop({ update: (dt) => seen.push(dt) });
    stop.freeze(0.1);
    stop.freeze(0.05);
    stop.update(0.04);
    stop.update(0.04);
    expect(stop.frozen).toBe(true);
    stop.update(0.04);
    expect(stop.frozen).toBe(false);
    stop.update(0.04);
    expect(seen).toEqual([0, 0, 0, 0.04]);
  });
});

describe('달려가기', () => {
  it('배율을 주면 그 배율이 이동 의사에 실린다', () => {
    const dash = new GoTo({ x: 5, z: 0 }, 3);
    expect(dash.moveIntent({ x: 0, z: 0 })?.pace).toBe(3);
    expect(new GoTo({ x: 5, z: 0 }).moveIntent({ x: 0, z: 0 })?.pace).toBe(1);
  });
});

describe('부딪히지 않는 길', () => {
  // 가운데(0, 0)에 반지름 1인 둥근 나무 둥치가 있다.
  const isClear = (point: Readonly<{ x: number; z: number }>, radius: number) =>
    Math.hypot(point.x, point.z) > 1 + radius;

  it('막힌 것이 없으면 곧장 간다', () => {
    expect(planRoute({ x: -3, z: 3 }, { x: 3, z: 3 }, 0.4, isClear)).toEqual([{ x: 3, z: 3 }]);
  });

  it('가운데에 나무가 있으면 옆으로 비켜선 자리를 거쳐 가고, 그 길은 어디도 나무에 닿지 않는다', () => {
    const from = { x: -3, z: 0 };
    const route = planRoute(from, { x: 3, z: 0 }, 0.4, isClear);
    expect(route).toHaveLength(2);
    expect(route.at(-1)).toEqual({ x: 3, z: 0 });
    expect(isPathClear(from, route[0]!, 0.4, isClear)).toBe(true);
    expect(isPathClear(route[0]!, route[1]!, 0.4, isClear)).toBe(true);
  });

  it('자리들을 차례로 거쳐 가고, 다 가면 끝난다', () => {
    const walk = new FollowRoute(
      [
        { x: 1, z: 0 },
        { x: 1, z: 1 },
      ],
      2,
    );
    expect(walk.moveIntent({ x: 0, z: 0 })?.dir).toEqual({ x: 1, z: 0 });
    expect(walk.moveIntent({ x: 1, z: 0 })?.dir.z).toBeCloseTo(1);
    expect(walk.moveIntent({ x: 1, z: 0 })?.pace).toBe(2);
    expect(walk.moveIntent({ x: 1, z: 1 })).toBeNull();
    expect(walk.arrived).toBe(true);
  });
});
