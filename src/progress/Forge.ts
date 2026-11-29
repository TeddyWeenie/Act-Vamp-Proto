import type { GearSlot, PartyMember } from '../battle/PartyMember';
import type { Supplies, SuppliesState } from '../battle/Supplies';

/** 강화 값을 정하는 숫자. 데이터(src/data/forge.ts)에서 넣어 준다. */
export interface ForgeRules {
  /** +0에서 +1로 올리는 은화. */
  readonly baseGold: number;
  /** 단계가 하나 오를 때마다 더 드는 은화. */
  readonly goldStep: number;
  /** +0에서 +1로 올리는 혈정석. */
  readonly baseShards: number;
  /** 단계가 하나 오를 때마다 더 드는 혈정석. */
  readonly shardStep: number;
  /** 올릴 수 있는 가장 높은 단계. */
  readonly maxLevel: number;
}

/** 강화 한 번의 값. */
export type ForgePrice = Required<Pick<SuppliesState, 'gold' | 'shards'>>;

/** 대장간에서 한 일의 결과. 실패하면 아무것도 바뀌지 않고 까닭을 알려 준다. */
export type ForgeResult =
  | { readonly ok: true; readonly level: number; readonly price: ForgePrice }
  | { readonly ok: false; readonly reason: string };

/**
 * 룬 대장간의 규칙: 무기·방어구 강화와 무기 바꿔 들기.
 * 값을 계산하고 물자에서 치르는 일만 맡고, 강화된 능력치는 PartyMember가 스스로 계산한다.
 * 확정 강화라 실패는 없다. 탐색 중에만 열리는지는 대장간을 여는 쪽(이야기)이 정한다.
 */
export class Forge {
  constructor(private readonly rules: ForgeRules) {}

  get maxLevel(): number {
    return this.rules.maxLevel;
  }

  /** 지금 단계에서 한 단계 올리는 값. 이미 최대면 null. */
  price(member: PartyMember, slot: GearSlot): ForgePrice | null {
    const level = member.gearLevel(slot);
    if (level >= this.rules.maxLevel) return null;
    return {
      gold: this.rules.baseGold + level * this.rules.goldStep,
      shards: this.rules.baseShards + level * this.rules.shardStep,
    };
  }

  /** 지금 강화할 수 있는지. 화면에서 버튼을 켜고 끄는 데 쓴다. */
  canUpgrade(member: PartyMember, slot: GearSlot, supplies: Supplies): boolean {
    const price = this.price(member, slot);
    return price !== null && supplies.canAfford(price);
  }

  /** 값을 치르고 장비를 한 단계 올린다. */
  upgrade(member: PartyMember, slot: GearSlot, supplies: Supplies): ForgeResult {
    const price = this.price(member, slot);
    if (!price) return { ok: false, reason: `+${this.rules.maxLevel}까지 강화할 수 있습니다.` };
    if (!supplies.spend(price)) return { ok: false, reason: '은화 또는 혈정석이 부족합니다.' };
    member.upgrade(slot);
    return { ok: true, level: member.gearLevel(slot), price };
  }

  /** 표준형과 중량형 무기를 바꿔 든다. 값은 들지 않는다. */
  switchWeapon(member: PartyMember): void {
    member.switchWeapon();
  }
}
