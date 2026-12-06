import { describe, expect, it } from 'vitest';
import { clipLength, frameAt, impactTime, isFinished } from '../src/game/logic/animation';
import { CELL, FIGURE_HEIGHT, FOOT_MARGIN, LUCIEN } from '../src/data/sprites';

describe('프레임 계산', () => {
  const walk = { frames: 6, fps: 10, loop: true };
  const attack = { frames: 6, fps: 12, loop: false };

  it('반복 동작은 처음으로 돌아간다', () => {
    expect(frameAt(walk, 0)).toBe(0);
    expect(frameAt(walk, 0.55)).toBe(5);
    expect(frameAt(walk, 0.6)).toBe(0);
    expect(isFinished(walk, 100)).toBe(false);
  });

  it('한 번만 재생하는 동작은 마지막 프레임에서 멈춘다', () => {
    expect(frameAt(attack, 10)).toBe(5);
    expect(isFinished(attack, 0.49)).toBe(false);
    expect(isFinished(attack, 0.5)).toBe(true);
  });
});

describe('리시엔 스프라이트 규격', () => {
  it('칸 규격이 자르기 도구와 같다', () => {
    expect(CELL).toBe(512);
    expect(FOOT_MARGIN).toBe(24);
    expect(FIGURE_HEIGHT).toBe(464);
  });

  it('앞뒤 대기와 걷기가 같은 프레임 수와 속도를 쓴다', () => {
    const { idle, walk, backIdle, backWalk } = LUCIEN.clips;
    expect(backIdle.frames).toBe(idle.frames);
    expect(backWalk.frames).toBe(walk.frames);
    expect(backWalk.fps).toBe(walk.fps);
  });
});

describe('키 포즈 + 홀드(칸마다 다른 시간)', () => {
  // 볼프 사선 베기: 80, 200, 100, 40, 130(임팩트), 120, 150, 100ms
  const slash = {
    frames: 8,
    fps: 12,
    loop: false,
    holds: [0.08, 0.2, 0.1, 0.04, 0.13, 0.12, 0.15, 0.1],
    impact: 4,
  };

  it('칸마다 적힌 시간만큼 머문다', () => {
    expect(frameAt(slash, 0)).toBe(0);
    expect(frameAt(slash, 0.079)).toBe(0);
    expect(frameAt(slash, 0.081)).toBe(1);
    expect(frameAt(slash, 0.39)).toBe(3);
    expect(frameAt(slash, 0.43)).toBe(4);
    expect(frameAt(slash, 5)).toBe(7);
  });

  it('맞는 순간은 임팩트 칸이 뜨는 때다', () => {
    expect(impactTime(slash)).toBeCloseTo(0.42);
    expect(impactTime({ frames: 6, fps: 12, loop: false })).toBeNull();
  });

  it('홀드를 다 더한 시간이 지나야 끝난다', () => {
    expect(clipLength(slash)).toBeCloseTo(0.92);
    expect(isFinished(slash, 0.9)).toBe(false);
    expect(isFinished(slash, 0.92)).toBe(true);
  });
});
