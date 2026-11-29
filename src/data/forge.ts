import type { ForgeRules } from '../progress/Forge';

/**
 * 룬 대장간의 값. 3D 프로토타입(src/core/rules.js)과 같다.
 * 단계 n에서 n+1로 올리는 값: 은화 50 + n × 40, 혈정석 2 + n. +3까지.
 */
export const FORGE_RULES: ForgeRules = {
  baseGold: 50,
  goldStep: 40,
  baseShards: 2,
  shardStep: 1,
  maxLevel: 3,
};
