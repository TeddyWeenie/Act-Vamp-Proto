import { ACTIVE_BALANCE } from '../balance/BalanceStore';
import type { BalanceSheet } from '../balance/BalanceSheet';
import type { EnemySpec } from '../battle/Enemy';

/** 전투 한 판: 나오는 적, 이겼을 때의 보상, 이긴 뒤의 진행 단계. */
export interface EncounterSpec {
  readonly enemies: readonly EnemySpec[];
  readonly reward: {
    readonly gold: number;
    readonly shards: number;
    readonly potions: number;
    readonly xp: number;
  };
  /** 이기면 넘어가는 진행 단계. */
  readonly nextStage: number;
}

/** 수치 표에서 고칠 수 없는 전투의 짜임: 누가 나오는지, 이름, 보스 여부, 이긴 뒤의 단계. */
const LAYOUTS = {
  /** 동력로 앞의 첫 전투. */
  sentinels: {
    title: '동력로 앞 첫 전투',
    enemies: [
      { id: 'e0', name: '폭주한 파수기' },
      { id: 'e1', name: '균열의 잔향' },
    ],
    nextStage: 2,
  },
  /** 핵심부의 보스전. */
  bellkeeper: {
    title: '핵심부 보스전',
    enemies: [
      { id: 'e0', name: '재의 종지기', boss: true },
      { id: 'e1', name: '혈정석 파수기' },
    ],
    nextStage: 3,
  },
} as const;

export type EncounterId = keyof typeof LAYOUTS;

/** 이야기에서 만나는 순서. */
export const ENCOUNTER_ORDER: readonly EncounterId[] = ['sentinels', 'bellkeeper'];

/** 사람이 읽는 전투 이름(시뮬레이터에 쓴다). */
export function encounterTitle(id: EncounterId): string {
  return LAYOUTS[id].title;
}

/** 수치 표 한 장으로 제1장의 전투 두 판을 만든다. 숫자는 모두 표(src/data/balance.json)에서 온다. */
export function encounterSpecs(sheet: BalanceSheet): Record<EncounterId, EncounterSpec> {
  const build = (id: EncounterId): EncounterSpec => {
    const numbers = sheet.encounters[id]!;
    return {
      enemies: LAYOUTS[id].enemies.map((enemy) => ({
        ...numbers.enemies[enemy.id]!,
        id: enemy.id,
        name: enemy.name,
        ...('boss' in enemy ? { boss: enemy.boss } : {}),
      })),
      reward: numbers.reward,
      nextStage: LAYOUTS[id].nextStage,
    };
  };
  return { sentinels: build('sentinels'), bellkeeper: build('bellkeeper') };
}

/** 이번에 켜진 게임이 쓰는 전투. 시뮬레이터에서 적용한 수치가 있으면 그것을 쓴다. */
export const ENCOUNTERS: Record<EncounterId, EncounterSpec> = encounterSpecs(ACTIVE_BALANCE);
