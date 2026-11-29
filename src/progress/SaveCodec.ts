import type { MemberState } from '../battle/PartyMember';
import type { SuppliesState } from '../battle/Supplies';
import type { Faction } from '../data/chapter1';
import type { CampaignState } from '../story/Campaign';

/** 저장 파일 한 개. 형식이 바뀌면 version을 올린다. */
export interface SaveData {
  readonly version: typeof SAVE_VERSION;
  /** 저장한 때(ISO 문자열). 이어하기 화면에 보여 준다. */
  readonly savedAt: string;
  readonly campaign: CampaignState;
}

/** 3D 프로토타입의 저장은 1이었다. 클래스로 옮긴 새 형식은 2부터 센다. */
export const SAVE_VERSION = 2;

/** 저장을 읽을 때 맞춰 볼 기준. 게임 데이터에서 넣어 준다. */
export interface SaveLimits {
  /** 일행의 id와 순서. */
  readonly partyIds: readonly string[];
  /** 진행 단계의 가장 큰 값. */
  readonly maxStage: number;
  /** 장비 강화의 가장 큰 단계. */
  readonly maxGearLevel: number;
  readonly maxLevel: number;
}

const FACTIONS: readonly Faction[] = ['vampire', 'wolf', 'human'];
const MEMBER_NUMBERS = [
  'hp',
  'bp',
  'mp',
  'maxHp',
  'maxBp',
  'maxMp',
  'atk',
  'mag',
  'def',
  'spd',
  'level',
  'xp',
  'weaponLevel',
  'armorLevel',
] as const;
const SUPPLY_NUMBERS = ['gold', 'shards', 'potions'] as const;

type Bag = Record<string, unknown>;

const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null;
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

/**
 * 여정 상태를 저장 글자로 바꾸고, 저장 글자를 믿을 수 있는 상태로 되돌린다.
 * 깨졌거나, 다른 게임 것이거나, 손으로 고쳐 말이 안 되는 값이 있으면 통째로 버린다(null).
 * 규칙은 3D 프로토타입의 restore와 같다: 일행 셋의 순서, 0 이상의 유한한 수, 레벨 1~99, 강화 +3까지.
 */
export class SaveCodec {
  constructor(private readonly limits: SaveLimits) {}

  encode(campaign: CampaignState, savedAt: Date = new Date()): string {
    const data: SaveData = { version: SAVE_VERSION, savedAt: savedAt.toISOString(), campaign };
    return JSON.stringify(data);
  }

  decode(text: string | null): SaveData | null {
    if (!text) return null;
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return null;
    }
    if (!isBag(raw) || raw.version !== SAVE_VERSION || typeof raw.savedAt !== 'string') return null;
    const campaign = this.campaign(raw.campaign);
    return campaign ? { version: SAVE_VERSION, savedAt: raw.savedAt, campaign } : null;
  }

  private campaign(raw: unknown): CampaignState | null {
    if (!isBag(raw)) return null;
    const { stage, choice } = raw;
    if (!Number.isInteger(stage) || (stage as number) < 0 || (stage as number) > this.limits.maxStage)
      return null;
    if (choice !== null && !FACTIONS.includes(choice as Faction)) return null;
    // 선택을 마친 뒤의 단계인데 선택이 없으면(또는 그 반대면) 말이 안 된다.
    if ((stage === 0) !== (choice === null)) return null;
    const supplies = this.supplies(raw.supplies);
    if (!supplies || !Array.isArray(raw.party) || raw.party.length !== this.limits.partyIds.length)
      return null;
    const party: MemberState[] = [];
    for (let i = 0; i < raw.party.length; i++) {
      const member = this.member(raw.party[i], this.limits.partyIds[i]!);
      if (!member) return null;
      party.push(member);
    }
    // 표시는 나중에 생겼으므로 없으면 빈 목록이다. 있는데 글자 목록이 아니면 말이 안 된다.
    const marks = raw.marks ?? [];
    if (!Array.isArray(marks) || !marks.every((mark) => typeof mark === 'string')) return null;
    return { stage: stage as number, choice: choice as Faction | null, supplies, party, marks };
  }

  private supplies(raw: unknown): SuppliesState | null {
    if (!isBag(raw) || !SUPPLY_NUMBERS.every((key) => isCount(raw[key]))) return null;
    return { gold: raw.gold as number, shards: raw.shards as number, potions: raw.potions as number };
  }

  private member(raw: unknown, id: string): MemberState | null {
    if (!isBag(raw) || raw.id !== id || typeof raw.heavy !== 'boolean') return null;
    if (!MEMBER_NUMBERS.every((key) => isCount(raw[key]))) return null;
    const n = raw as Record<(typeof MEMBER_NUMBERS)[number], number>;
    const { maxGearLevel, maxLevel } = this.limits;
    if (!Number.isInteger(n.level) || n.level < 1 || n.level > maxLevel) return null;
    if (n.maxHp <= 0 || n.maxMp <= 0) return null;
    if (![n.weaponLevel, n.armorLevel].every((v) => Number.isInteger(v) && v <= maxGearLevel)) return null;
    const state: MemberState = {
      id,
      hp: n.hp,
      bp: n.bp,
      mp: n.mp,
      maxHp: n.maxHp,
      maxBp: n.maxBp,
      maxMp: n.maxMp,
      atk: n.atk,
      mag: n.mag,
      def: n.def,
      spd: n.spd,
      level: n.level,
      xp: n.xp,
      weaponLevel: n.weaponLevel,
      armorLevel: n.armorLevel,
      heavy: raw.heavy as boolean,
    };
    return state;
  }
}
