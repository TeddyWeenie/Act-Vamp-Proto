import type { GearSlot } from '../../battle/PartyMember';
import { TOWNSFOLK } from '../../data/townsfolk';
import { Forge, type ForgeRules } from '../../progress/Forge';
import type { Campaign } from '../../story/Campaign';

/** 보스전 전에 대장간에서 무엇을 하는지. */
export type ForgePlan = 'none' | 'weapons' | 'all';

/** 전투와 전투 사이에 플레이어가 하는 일. 시뮬레이터는 이 길을 따라 일행을 키운 뒤 싸운다. */
export interface Route {
  /** 곁가지 전투(물레방앗간)를 하고 주민 선물을 받는지. */
  readonly sidequest: boolean;
  /** 대장간에서 강화하는 방식. */
  readonly forge: ForgePlan;
}

export const DEFAULT_ROUTE: Route = { sidequest: true, forge: 'all' };

/** 무기를 먼저, 그다음 방어구. 강화 순서는 일행 순서(리시엔, 볼프, 에다)를 따른다. */
const SLOTS: Record<ForgePlan, readonly GearSlot[]> = {
  none: [],
  weapons: ['weapon'],
  all: ['weapon', 'armor'],
};

/**
 * 전투 사이의 준비: 주민 선물을 받고, 대장간에서 가진 은화·혈정석으로 장비를 올린다.
 * 게임 화면과 같은 Forge 규칙을 쓰므로 값과 한도가 게임과 같다.
 */
export class Journey {
  private readonly forge: Forge;

  constructor(
    private readonly route: Route,
    forgeRules: ForgeRules,
  ) {
    this.forge = new Forge(forgeRules);
  }

  get sidequest(): boolean {
    return this.route.sidequest;
  }

  /** 첫 전투 뒤 마을을 돌며 주민에게서 받는 선물. 곁가지 전투를 해야 받는 것은 그 뒤에 받는다. */
  collectGifts(campaign: Campaign, afterSidequest: boolean): void {
    if (!this.route.sidequest) return;
    for (const folk of TOWNSFOLK) {
      const gift = folk.gift;
      if (!gift || Boolean(gift.needs) !== afterSidequest) continue;
      campaign.supplies.add(gift.supplies);
    }
  }

  /**
   * 보스전 직전 대장간: 값이 가장 싼 강화부터 살 수 있을 때까지 산다.
   * 같은 값이면 앞 자리(무기)와 앞사람을 먼저 올린다. 몇 번 올렸는지 돌려준다.
   */
  shop(campaign: Campaign): number {
    const slots = SLOTS[this.route.forge];
    let bought = 0;
    for (;;) {
      let best: { member: (typeof campaign.party)[number]; slot: GearSlot; cost: number } | null = null;
      for (const slot of slots) {
        for (const member of campaign.party) {
          if (!this.forge.canUpgrade(member, slot, campaign.supplies)) continue;
          const price = this.forge.price(member, slot)!;
          const cost = price.gold + price.shards * 25;
          if (!best || cost < best.cost) best = { member, slot, cost };
        }
      }
      if (!best) return bought;
      this.forge.upgrade(best.member, best.slot, campaign.supplies);
      bought += 1;
    }
  }
}
