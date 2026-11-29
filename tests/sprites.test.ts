import { describe, expect, it } from 'vitest';
import {
  EDDA_CARDINAL,
  LUCIEN,
  RIFT_ECHO,
  SENTINEL,
  WOLF_CARDINAL,
  type HeroClip,
} from '../src/data/sprites';

describe('리시엔 스프라이트 표', () => {
  it('앞모습과 뒷모습 자세가 짝을 이룬다', () => {
    const pairs: [HeroClip, HeroClip][] = [
      ['idle', 'backIdle'],
      ['walk', 'backWalk'],
      ['attack', 'backAttack'],
    ];
    for (const [front, back] of pairs) {
      expect(LUCIEN.clips[back].frames).toBe(LUCIEN.clips[front].frames);
      expect(LUCIEN.clips[back].fps).toBe(LUCIEN.clips[front].fps);
      expect(LUCIEN.clips[back].loop).toBe(LUCIEN.clips[front].loop);
    }
  });

  it('모든 그림에 원래 바라보는 방향이 적혀 있다', () => {
    for (const clip of Object.values(LUCIEN.clips)) expect(['left', 'right']).toContain(clip.faces);
  });
});

describe('동료와 적의 스프라이트 표', () => {
  it('동료의 옆모습은 왼쪽과 오른쪽을 따로 그려 뒤집지 않는다', () => {
    for (const sheet of [WOLF_CARDINAL, EDDA_CARDINAL]) {
      for (const pose of ['Idle', 'Walk'] as const) {
        expect(sheet.clips[`left${pose}`].faces).toBe('left');
        expect(sheet.clips[`right${pose}`].faces).toBe('right');
        expect(sheet.clips[`left${pose}`].url).not.toBe(sheet.clips[`right${pose}`].url);
      }
    }
  });

  it('동료의 공격은 전투 대형에서 보는 오른쪽 그림 하나를 쓴다', () => {
    for (const sheet of [WOLF_CARDINAL, EDDA_CARDINAL]) {
      for (const clip of ['frontAttack', 'backAttack', 'leftAttack', 'rightAttack'] as const) {
        expect(sheet.clips[clip].url).toBe(sheet.clips.rightAttack.url);
        expect(sheet.clips[clip].faces).toBe('right');
      }
    }
  });

  it('적은 모두 왼쪽(아군 쪽)을 보고 그려져 있다', () => {
    for (const sheet of [SENTINEL, RIFT_ECHO]) {
      for (const clip of Object.values(sheet.clips)) expect(clip.faces).toBe('left');
    }
  });
});
