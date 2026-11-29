import type { SaveLimits } from '../progress/SaveCodec';
import { FORGE_RULES } from './forge';
import { HERO_SPECS } from './party';

/** 저장을 읽을 때 맞춰 볼 기준. 진행 단계는 0(시작)~3(보스 처치). */
export const SAVE_LIMITS: SaveLimits = {
  partyIds: HERO_SPECS.map((spec) => spec.id),
  maxStage: 3,
  maxGearLevel: FORGE_RULES.maxLevel,
  maxLevel: 99,
};
