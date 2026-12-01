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
  /** 이기면 넘어가는 진행 단계. 없으면(곁가지 전투) 단계는 그대로다. */
  readonly nextStage?: number;
}

/** 수치 표에서 고칠 수 없는 전투의 짜임: 누가 나오는지, 이름, 보스 여부, 이긴 뒤의 단계. */
interface EncounterLayout {
  readonly title: string;
  readonly enemies: readonly { readonly id: string; readonly name: string; readonly boss?: boolean }[];
  /** 없으면 곁가지 전투다. */
  readonly nextStage?: number;
}

export type EncounterId = 'sentinels' | 'riverside' | 'bellkeeper';

const LAYOUTS: Readonly<Record<EncounterId, EncounterLayout>> = {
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
  /** 물레방앗간 서쪽 빈터의 곁가지 전투. 이겨도 단계는 바뀌지 않는다. */
  riverside: {
    title: '물레방앗간 곁가지 전투',
    enemies: [
      { id: 'e0', name: '균열의 잔향' },
      { id: 'e1', name: '균열의 잔향' },
    ],
  },
};

/** 이야기에서 만나는 순서. */
export const ENCOUNTER_ORDER: readonly EncounterId[] = ['sentinels', 'riverside', 'bellkeeper'];

/** 하지 않아도 이야기가 이어지는 곁가지 전투. */
export function isSideEncounter(id: EncounterId): boolean {
  return LAYOUTS[id].nextStage === undefined;
}

/** 사람이 읽는 전투 이름(시뮬레이터에 쓴다). */
export function encounterTitle(id: EncounterId): string {
  return LAYOUTS[id].title;
}

/** 수치 표 한 장으로 제1장의 전투 세 판(본 줄거리 둘, 곁가지 하나)을 만든다. 숫자는 모두 표(src/data/balance.json)에서 온다. */
export function encounterSpecs(sheet: BalanceSheet): Record<EncounterId, EncounterSpec> {
  const build = (id: EncounterId): EncounterSpec => {
    const numbers = sheet.encounters[id]!;
    const layout = LAYOUTS[id];
    return {
      enemies: LAYOUTS[id].enemies.map((enemy) => ({
        ...numbers.enemies[enemy.id]!,
        id: enemy.id,
        name: enemy.name,
        ...(enemy.boss ? { boss: true } : {}),
      })),
      reward: numbers.reward,
      ...(layout.nextStage !== undefined ? { nextStage: layout.nextStage } : {}),
    };
  };
  return { sentinels: build('sentinels'), riverside: build('riverside'), bellkeeper: build('bellkeeper') };
}

/** 이번에 켜진 게임이 쓰는 전투. 시뮬레이터에서 적용한 수치가 있으면 그것을 쓴다. */
export const ENCOUNTERS: Record<EncounterId, EncounterSpec> = encounterSpecs(ACTIVE_BALANCE);
