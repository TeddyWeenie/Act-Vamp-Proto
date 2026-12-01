import { DEFAULT_BALANCE, type RuleSheet } from '../balance/BalanceSheet';
import { Battle } from '../battle/Battle';
import { Enemy } from '../battle/Enemy';
import { PartyMember, type HeroSpec, type MemberState } from '../battle/PartyMember';
import { Supplies, type SuppliesState } from '../battle/Supplies';
import type { Faction } from '../data/chapter1';
import type { EncounterSpec } from '../data/encounters';

/** 되돌릴 수 있도록 떠 둔 여정의 상태. 전투에서 지면 이 상태로 돌아간다. */
export interface CampaignState {
  readonly stage: number;
  readonly choice: Faction | null;
  readonly supplies: SuppliesState;
  readonly party: readonly MemberState[];
  /** 한 번만 일어나는 일의 표시(주민을 만남, 선물을 받음, 곁가지 전투를 이김). 옛 저장에는 없다. */
  readonly marks?: readonly string[];
}

/**
 * 한 번의 여정: 일행, 물자, 진행 단계, 첫 선택을 맡는다.
 * 전투를 열고 보상을 나눠 주는 일도 여기서 하므로, 화면 쪽은 수치를 직접 만지지 않는다.
 * 전투 규칙과 성장, 첫 선택의 보탬은 수치 표(RuleSheet)에서 받아 일행과 전투에 나눠 준다.
 */
export class Campaign {
  readonly party: readonly PartyMember[];
  readonly supplies: Supplies;
  private stageValue = 0;
  private choiceValue: Faction | null = null;
  private readonly marks = new Set<string>();

  constructor(
    heroes: readonly HeroSpec[],
    supplies: SuppliesState,
    private readonly rules: RuleSheet = DEFAULT_BALANCE.rules,
  ) {
    this.party = heroes.map((spec) => new PartyMember(spec, rules.growth, rules.damage));
    this.supplies = new Supplies(supplies);
  }

  /** 진행 단계. 0 기록관을 만나기 전, 1 선택을 마침, 2 첫 전투 승리, 3 보스 처치. */
  get stage(): number {
    return this.stageValue;
  }

  get choice(): Faction | null {
    return this.choiceValue;
  }

  /** 누구의 지원을 받을지 정한다. 한 번만 고를 수 있다. */
  choose(faction: Faction): boolean {
    if (this.stageValue !== 0) return false;
    this.choiceValue = faction;
    this.stageValue = 1;
    const bonus = this.rules.choice;
    if (faction === 'human') this.supplies.add({ potions: bonus.potions });
    if (faction === 'wolf') for (const member of this.party) member.fortify(bonus.barrier);
    if (faction === 'vampire') this.supplies.add({ gold: bonus.gold });
    return true;
  }

  /** 한 번만 일어나는 일을 적어 둔다. 처음 적었으면 true, 이미 있었으면 false. */
  mark(id: string): boolean {
    if (this.marks.has(id)) return false;
    this.marks.add(id);
    return true;
  }

  /** 그 일이 이미 일어났는지. */
  has(id: string): boolean {
    return this.marks.has(id);
  }

  /** 전투 한 판을 연다. */
  engage(encounter: EncounterSpec): Battle {
    return new Battle(
      this.party,
      encounter.enemies.map((spec) => new Enemy(spec, this.rules.damage)),
      this.supplies,
      this.rules.battle,
    );
  }

  /** 이긴 전투의 보상을 받는다. 경험치가 모이면 레벨이 오르고, 모두 회복한다. */
  claim(battle: Battle, encounter: EncounterSpec): boolean {
    if (battle.phase !== 'victory') return false;
    const { gold, shards, potions, xp } = encounter.reward;
    this.supplies.add({ gold, shards, potions });
    for (const member of this.party) {
      member.gainXp(xp);
      member.recover();
    }
    // 곁가지 전투처럼 다음 단계가 없는 전투는 단계를 그대로 둔다.
    this.stageValue = encounter.nextStage ?? this.stageValue;
    return true;
  }

  /** 야영: 값 없이 모두의 생명력, 배리어, 마력을 채운다. 전투 밖에서만 부른다. */
  rest(): void {
    for (const member of this.party) member.recover();
  }

  save(): CampaignState {
    return {
      stage: this.stageValue,
      choice: this.choiceValue,
      supplies: this.supplies.save(),
      party: this.party.map((member) => member.save()),
      marks: [...this.marks],
    };
  }

  load(state: CampaignState): void {
    this.stageValue = state.stage;
    this.choiceValue = state.choice;
    this.supplies.load(state.supplies);
    this.party.forEach((member, i) => member.load(state.party[i]!));
    this.marks.clear();
    for (const id of state.marks ?? []) this.marks.add(id);
  }
}
