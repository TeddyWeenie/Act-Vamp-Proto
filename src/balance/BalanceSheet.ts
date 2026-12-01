import defaults from '../data/balance.json';
import type { ForgeRules } from '../progress/Forge';

/** 시간 막대(행동 게이지)와 배리어 회복. */
export interface BattleRules {
  /** 행동 게이지가 차는 빠르기: 초당 민첩 × 이 값. */
  readonly gaugeRate: number;
  /** 게이지가 이만큼 차면 행동한다. */
  readonly gaugeFull: number;
  /** 아군 배리어가 초당 저절로 차는 양. */
  readonly barrierRegen: number;
  /** 아군 첫 사람이 전투를 시작할 때의 게이지. */
  readonly partyStartAp: number;
  /** 뒤 사람으로 갈수록 시작 게이지가 줄어드는 양. */
  readonly partyStartStep: number;
}

/** 피해를 받는 방식. */
export interface DamageRules {
  /** 방어 중 피해 배율. */
  readonly guardRatio: number;
  /** 파쇄가 배리어에 주는 배율. */
  readonly breakerRatio: number;
  /** 배리어가 깨질 때 밀리는 행동 게이지. */
  readonly breakDelay: number;
}

/** 레벨 한 번에 오르는 능력치. */
export interface LevelGrowth {
  readonly hp: number;
  readonly bp: number;
  readonly mp: number;
  readonly atk: number;
  readonly mag: number;
  readonly def: number;
  readonly spd: number;
}

/** 장비 강화와 성장. */
export interface GrowthRules {
  readonly weaponStep: number;
  readonly armorStep: number;
  readonly heavyAtk: number;
  readonly heavySpd: number;
  readonly xpPerLevel: number;
  readonly perLevel: LevelGrowth;
}

/** 오린 앞에서 고른 세력이 주는 보탬. */
export interface ChoiceRules {
  readonly potions: number;
  readonly barrier: number;
  readonly gold: number;
}

export interface RuleSheet {
  readonly battle: BattleRules;
  readonly damage: DamageRules;
  readonly growth: GrowthRules;
  readonly choice: ChoiceRules;
  /** 룬 대장간의 강화 값. */
  readonly forge: ForgeRules;
}

/** 명령 하나의 계수. 어떤 이름이 있는지는 명령마다 다르다(비용 cost, 회복량 amount 등). */
export type CommandNumbers = Readonly<Record<string, number>>;

/** 아군 한 사람의 레벨 1 능력치와 명령 다섯 가지의 계수. */
export interface HeroNumbers {
  readonly hp: number;
  readonly bp: number;
  readonly mp: number;
  readonly atk: number;
  readonly mag: number;
  readonly def: number;
  readonly spd: number;
  readonly attack: CommandNumbers;
  readonly skill: CommandNumbers;
  readonly support: CommandNumbers;
  readonly guard: CommandNumbers;
  readonly potion: CommandNumbers;
}

export interface EnemyNumbers {
  readonly hp: number;
  readonly bp: number;
  readonly atk: number;
  readonly def: number;
  readonly spd: number;
  readonly startAp: number;
}

export interface RewardNumbers {
  readonly gold: number;
  readonly shards: number;
  readonly potions: number;
  readonly xp: number;
}

export interface EncounterNumbers {
  readonly enemies: Readonly<Record<string, EnemyNumbers>>;
  readonly reward: RewardNumbers;
}

/**
 * 전투 수치 전부를 담은 한 장의 표. 이름·대사·기술의 종류는 코드에 두고, 숫자만 여기에 모은다.
 * 기본값은 src/data/balance.json이고, 시뮬레이터에서 고친 표는 같은 모양으로 저장·내보내기한다.
 */
export interface BalanceSheet {
  readonly version: 1;
  readonly rules: RuleSheet;
  readonly heroes: Readonly<Record<string, HeroNumbers>>;
  readonly encounters: Readonly<Record<string, EncounterNumbers>>;
  readonly supplies: { readonly gold: number; readonly shards: number; readonly potions: number };
}

/** 저장소에 있는 기본 수치. 이 값은 바꾸지 않고 읽기만 한다. */
export const DEFAULT_BALANCE: BalanceSheet = deepFreeze(defaults as BalanceSheet);

/**
 * 어디서 왔는지 모르는 값(저장해 둔 표, 불러온 파일)을 기본 표의 모양에 맞춘다.
 * 기본 표에 있는 칸만 받고, 숫자가 아니거나 빠진 칸은 기본값으로 채운다.
 * 그래서 나중에 기본 표에 새 칸이 생겨도 예전에 저장한 표를 그대로 읽을 수 있다.
 */
export function normalizeBalance(raw: unknown, base: BalanceSheet = DEFAULT_BALANCE): BalanceSheet {
  return deepFreeze(mergeShape(base, raw) as BalanceSheet);
}

/** 두 표가 다른 칸의 경로("heroes.wolf.hp" 꼴)를 모두 돌려준다. */
export function diffBalance(a: BalanceSheet, b: BalanceSheet): string[] {
  const changed: string[] = [];
  walkNumbers(a, '', (path, value) => {
    if (readPath(b, path) !== value) changed.push(path);
  });
  return changed;
}

/** "heroes.wolf.hp" 같은 경로의 숫자를 읽는다. 없으면 undefined. */
export function readPath(sheet: unknown, path: string): number | undefined {
  let node: unknown = sheet;
  for (const key of path.split('.')) {
    if (!isRecord(node)) return undefined;
    node = node[key];
  }
  return typeof node === 'number' ? node : undefined;
}

/** 경로 하나의 숫자만 바꾼 새 표를 만든다. 원래 표는 그대로 둔다. */
export function withValue(sheet: BalanceSheet, path: string, value: number): BalanceSheet {
  const keys = path.split('.');
  const update = (node: unknown, depth: number): unknown => {
    if (!isRecord(node)) return node;
    const key = keys[depth]!;
    if (!(key in node)) return node;
    const next = depth === keys.length - 1 ? value : update(node[key], depth + 1);
    return { ...node, [key]: next };
  };
  return deepFreeze(update(sheet, 0) as BalanceSheet);
}

/** 표 안의 모든 숫자 칸을 경로와 함께 돌아본다. */
export function walkNumbers(
  sheet: unknown,
  prefix: string,
  visit: (path: string, value: number) => void,
): void {
  if (!isRecord(sheet)) return;
  for (const [key, value] of Object.entries(sheet)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (key === 'version') continue;
    if (typeof value === 'number') visit(path, value);
    else walkNumbers(value, path, visit);
  }
}

function mergeShape(base: unknown, raw: unknown): unknown {
  if (typeof base === 'number') {
    return typeof raw === 'number' && Number.isFinite(raw) ? raw : base;
  }
  if (!isRecord(base)) return base;
  const source = isRecord(raw) ? raw : {};
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(base)) out[key] = mergeShape(base[key], source[key]);
  return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function deepFreeze<T>(value: T): T {
  if (isRecord(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}
