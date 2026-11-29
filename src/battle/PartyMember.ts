import { DEFAULT_BALANCE, type DamageRules, type GrowthRules } from '../balance/BalanceSheet';
import { Combatant } from './Combatant';
import type { Command } from './commands';

/** 아군 한 사람의 레벨 1 수치와 소개. */
export interface HeroSpec {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly hp: number;
  readonly bp: number;
  readonly mp: number;
  readonly atk: number;
  readonly mag: number;
  readonly def: number;
  readonly spd: number;
  readonly weapon: string;
  readonly armor: string;
  /** 숫자 1~5에 놓이는 명령 다섯 가지. */
  readonly commands: readonly Command[];
}

/** 강화할 수 있는 장비 자리. */
export type GearSlot = 'weapon' | 'armor';

/** 되돌릴 수 있도록 떠 둔 아군 한 사람의 상태. */
export interface MemberState {
  /** 누구의 상태인지. 저장을 불러올 때 일행 순서가 맞는지 본다. */
  readonly id: string;
  readonly hp: number;
  readonly bp: number;
  readonly mp: number;
  readonly maxHp: number;
  readonly maxBp: number;
  readonly maxMp: number;
  readonly atk: number;
  readonly mag: number;
  readonly def: number;
  readonly spd: number;
  readonly level: number;
  readonly xp: number;
  /** 무기 강화 단계(0~3). */
  readonly weaponLevel: number;
  /** 방어구 강화 단계(0~3). */
  readonly armorLevel: number;
  /** 중량형 무기를 들었는지. */
  readonly heavy: boolean;
}

/**
 * 플레이어가 명령을 내리는 아군. 마력(MP), 능력치, 장비, 성장을 스스로 관리한다.
 * 무엇을 할 수 있는지는 넘겨받은 명령 목록이 정하므로, 새 캐릭터는 수치와 명령만 바꿔 만든다.
 * 강화 폭과 레벨마다 오르는 양은 수치 표(GrowthRules)에서 받는다.
 */
export class PartyMember extends Combatant {
  readonly role: string;
  readonly weapon: string;
  readonly armor: string;
  readonly commands: readonly Command[];

  private mpValue: number;
  private maxMpValue: number;
  private baseMaxBp: number;
  private atkValue: number;
  private magValue: number;
  private spdValue: number;
  private levelValue = 1;
  private xpValue = 0;
  private weaponLevelValue = 0;
  private armorLevelValue = 0;
  private heavy = false;

  constructor(
    spec: HeroSpec,
    private readonly growth: GrowthRules = DEFAULT_BALANCE.rules.growth,
    damage: DamageRules = DEFAULT_BALANCE.rules.damage,
  ) {
    super(spec.id, spec.name, spec.hp, spec.def, spec.hp, spec.bp, damage);
    this.role = spec.role;
    this.weapon = spec.weapon;
    this.armor = spec.armor;
    this.commands = spec.commands;
    this.mpValue = spec.mp;
    this.maxMpValue = spec.mp;
    this.baseMaxBp = spec.bp;
    this.atkValue = spec.atk;
    this.magValue = spec.mag;
    this.spdValue = spec.spd;
  }

  get mp(): number {
    return this.mpValue;
  }

  get maxMp(): number {
    return this.maxMpValue;
  }

  get maxBp(): number {
    return this.baseMaxBp + this.armorLevelValue * this.growth.armorStep;
  }

  get mag(): number {
    return this.magValue;
  }

  get level(): number {
    return this.levelValue;
  }

  get xp(): number {
    return this.xpValue;
  }

  get weaponLevel(): number {
    return this.weaponLevelValue;
  }

  get armorLevel(): number {
    return this.armorLevelValue;
  }

  /** 중량형 무기를 들었는지. 공격력이 오르고 민첩이 내려간다. */
  get heavyWeapon(): boolean {
    return this.heavy;
  }

  /** 장비 자리의 강화 단계. */
  gearLevel(slot: GearSlot): number {
    return slot === 'weapon' ? this.weaponLevelValue : this.armorLevelValue;
  }

  /** 무기 강화와 형태까지 더한 공격력. */
  get attackPower(): number {
    const { weaponStep, heavyAtk } = this.growth;
    return this.atkValue + this.weaponLevelValue * weaponStep + (this.heavy ? heavyAtk : 0);
  }

  /** 무기 형태까지 반영한 민첩. 행동 게이지가 차는 빠르기다. */
  get speed(): number {
    return this.spdValue - (this.heavy ? this.growth.heavySpd : 0);
  }

  spendMp(cost: number): void {
    this.mpValue -= cost;
  }

  restoreMp(amount: number): void {
    this.mpValue = Math.min(this.maxMpValue, this.mpValue + amount);
  }

  /** 배리어 한도 자체를 늘린다(군단의 지원처럼 전투 밖에서 받는 보탬). */
  fortify(amount: number): void {
    this.baseMaxBp += amount;
    this.setVitals({ bp: this.bp + amount });
  }

  /** 경험치를 얻고, 모이면 레벨이 오른다. */
  gainXp(amount: number): void {
    const { xpPerLevel, perLevel: grow } = this.growth;
    this.xpValue += amount;
    while (this.xpValue >= this.levelValue * xpPerLevel) {
      this.xpValue -= this.levelValue * xpPerLevel;
      this.levelValue += 1;
      this.baseMaxBp += grow.bp;
      this.maxMpValue += grow.mp;
      this.atkValue += grow.atk;
      this.magValue += grow.mag;
      this.spdValue += grow.spd;
      this.setVitals({ maxHp: this.maxHp + grow.hp, def: this.def + grow.def });
    }
  }

  /**
   * 장비 한 자리를 한 단계 올린다. 값을 치르는 일과 한도 확인은 대장간(Forge)이 맡는다.
   * 방어구를 올리면 늘어난 한도만큼 배리어도 바로 채워진다.
   */
  upgrade(slot: GearSlot): void {
    if (slot === 'weapon') {
      this.weaponLevelValue += 1;
      return;
    }
    const before = this.maxBp;
    this.armorLevelValue += 1;
    this.setVitals({ bp: Math.min(this.maxBp, this.bp + (this.maxBp - before)) });
  }

  /** 표준형과 중량형 무기를 바꿔 든다. */
  switchWeapon(): void {
    this.heavy = !this.heavy;
  }

  /** 생명력, 배리어, 마력을 모두 채운다. */
  recover(): void {
    this.setVitals({ hp: this.maxHp, bp: this.maxBp });
    this.mpValue = this.maxMpValue;
  }

  save(): MemberState {
    return {
      id: this.id,
      hp: this.hp,
      bp: this.bp,
      mp: this.mpValue,
      maxHp: this.maxHp,
      maxBp: this.baseMaxBp,
      maxMp: this.maxMpValue,
      atk: this.atkValue,
      mag: this.magValue,
      def: this.def,
      spd: this.spdValue,
      level: this.levelValue,
      xp: this.xpValue,
      weaponLevel: this.weaponLevelValue,
      armorLevel: this.armorLevelValue,
      heavy: this.heavy,
    };
  }

  load(state: MemberState): void {
    this.baseMaxBp = state.maxBp;
    this.maxMpValue = state.maxMp;
    this.atkValue = state.atk;
    this.magValue = state.mag;
    this.spdValue = state.spd;
    this.levelValue = state.level;
    this.xpValue = state.xp;
    this.weaponLevelValue = state.weaponLevel;
    this.armorLevelValue = state.armorLevel;
    this.heavy = state.heavy;
    this.mpValue = Math.min(state.mp, state.maxMp);
    // 한도를 넘는 값은 한도로 깎는다(손으로 고친 저장 파일 대비).
    this.setVitals({
      maxHp: state.maxHp,
      def: state.def,
      hp: Math.min(state.hp, state.maxHp),
      bp: Math.min(state.bp, this.maxBp),
    });
  }
}
