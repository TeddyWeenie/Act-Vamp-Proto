import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import {
  DIAGONALS,
  EDA_CAST_KEYS,
  LUCIEN_THRUST_KEYS,
  WOLF_SLASH_KEYS,
  keyPoseUrl,
} from '../src/data/keyPoses';

describe('대각선 키 포즈 띠', () => {
  for (const strip of [WOLF_SLASH_KEYS, LUCIEN_THRUST_KEYS, EDA_CAST_KEYS]) {
    it(`${strip.base}: 네 방향 파일이 다 있고 시간표가 칸 수와 맞다`, () => {
      for (const d of DIAGONALS) expect(existsSync(`public${keyPoseUrl(strip, d)}`)).toBe(true);
      expect(strip.holds).toHaveLength(strip.frames);
      expect(strip.impact).toBeLessThan(strip.frames);
    });
  }
});
