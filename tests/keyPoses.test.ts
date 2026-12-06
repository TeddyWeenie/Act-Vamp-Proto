import { describe, expect, it } from 'vitest';
import {
  DIAGONALS,
  EDA_CAST_KEYS,
  FOE_ATTACK_KEYS,
  LUCIEN_THRUST_KEYS,
  WOLF_SLASH_KEYS,
  keyPoseUrl,
} from '../src/data/keyPoses';

describe('대각선 키 포즈 띠', () => {
  for (const strip of [
    WOLF_SLASH_KEYS,
    LUCIEN_THRUST_KEYS,
    EDA_CAST_KEYS,
    ...Object.values(FOE_ATTACK_KEYS),
  ]) {
    it(`${strip.base}: 네 방향 이름이 서로 다르고 시간표가 칸 수와 맞다`, () => {
      expect(new Set(DIAGONALS.map((d) => keyPoseUrl(strip, d))).size).toBe(4);
      expect(strip.holds).toHaveLength(strip.frames);
      expect(strip.impact).toBeLessThan(strip.frames);
      expect(strip.cell.footY).toBeGreaterThan(0);
      expect(strip.cell.footY).toBeLessThan(strip.cell.h);
    });
  }
});
