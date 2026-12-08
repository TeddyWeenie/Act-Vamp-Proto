import { describe, expect, it } from 'vitest';
import {
  BELLKEEPER,
  BLOOD_WARDEN,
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

  it('에다의 공격은 전투 대형에서 보는 오른쪽 그림 하나를 쓴다', () => {
    for (const clip of ['frontAttack', 'backAttack', 'leftAttack', 'rightAttack'] as const) {
      expect(EDDA_CARDINAL.clips[clip].url).toBe(EDDA_CARDINAL.clips.rightAttack.url);
      expect(EDDA_CARDINAL.clips[clip].faces).toBe('right');
    }
  });

  it('볼프의 사선 베기는 방향마다 따로 렌더한 키 포즈 8장이고, 어느 방향도 뒤집지 않는다', () => {
    const { leftAttack, rightAttack, frontAttack, backAttack } = WOLF_CARDINAL.clips;
    expect(rightAttack.faces).toBe('right');
    expect(leftAttack.faces).toBe('left');
    expect(frontAttack.faces).toBe('center');
    expect(backAttack.faces).toBe('center');
    expect(leftAttack.url).not.toBe(rightAttack.url);
    for (const clip of [leftAttack, rightAttack, frontAttack, backAttack]) {
      expect(clip.frames).toBe(8);
      expect(clip.holds).toHaveLength(8);
      expect(clip.impact).toBe(4);
    }
  });

  it('적의 한쪽 그림은 모두 왼쪽(아군 쪽)을 보고, 대각선 공격·기본 동작 그림은 뒤집지 않는다', () => {
    for (const sheet of [SENTINEL, RIFT_ECHO, BELLKEEPER, BLOOD_WARDEN]) {
      for (const [name, clip] of Object.entries(sheet.clips)) {
        expect(clip.faces).toBe(/^(fr|fl|br|bl)[A-Z]/.test(name) ? 'center' : 'left');
      }
    }
  });

  it('적 네 종의 기본 동작은 공격 띠와 같은 칸·크기 보정을 쓰고, 대쉬는 날기 칸에서 멈춘다', () => {
    for (const sheet of [SENTINEL, RIFT_ECHO, BELLKEEPER, BLOOD_WARDEN]) {
      const attack = sheet.clips.frAttack;
      for (const name of ['frIdle', 'flWalk', 'brReady', 'blDash'] as const) {
        const clip = sheet.clips[name];
        expect(clip.scale).toBe(attack.scale);
        expect(clip.cellAspect).toBe(attack.cellAspect);
        expect(clip.footMargin).toBe(attack.footMargin);
      }
      expect(sheet.clips.frReady.frames).toBe(6);
      expect(sheet.clips.frDash.loop).toBe(false);
      expect(sheet.clips.frDash.launch).toBe(4);
      expect(
        new Set(['frWalk', 'flWalk', 'brWalk', 'blWalk'].map((n) => sheet.clips[n as 'frWalk'].url)).size,
      ).toBe(4);
    }
  });

  it('적 네 종은 대각선마다 다른 공격 띠를 쓰고, 맞는 칸이 있다', () => {
    for (const sheet of [SENTINEL, RIFT_ECHO, BELLKEEPER, BLOOD_WARDEN]) {
      const diag = (['frAttack', 'flAttack', 'brAttack', 'blAttack'] as const).map((n) => sheet.clips[n]);
      expect(new Set(diag.map((c) => c.url)).size).toBe(4);
      for (const clip of diag) {
        expect(clip.impact).toBeDefined();
        expect(clip.frames).toBe(diag[0]!.frames);
      }
    }
  });
});
