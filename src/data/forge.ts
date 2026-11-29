import { ACTIVE_BALANCE } from '../balance/BalanceStore';
import type { ForgeRules } from '../progress/Forge';

/**
 * 룬 대장간의 값. 숫자는 수치 표(src/data/balance.json의 rules.forge)에서 오고, 기본값은 3D 프로토타입(src/core/rules.js)과 같다.
 * 단계 n에서 n+1로 올리는 값: 은화 baseGold + n × goldStep, 혈정석 baseShards + n × shardStep. maxLevel까지.
 */
export const FORGE_RULES: ForgeRules = ACTIVE_BALANCE.rules.forge;
