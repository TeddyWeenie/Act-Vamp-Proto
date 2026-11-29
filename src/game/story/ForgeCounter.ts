import type { GearSlot, PartyMember } from '../../battle/PartyMember';
import type { Forge } from '../../progress/Forge';
import type { Campaign } from '../../story/Campaign';
import type { ForgeDesk, ForgeQuote } from './screens';

/** 대장간에서 일이 벌어질 때 장면 쪽이 보여 줄 반응(대장장이가 망치를 내리친다). */
export interface Workshop {
  hammer(): void;
}

/**
 * 대장간 창구. 화면(ForgeScreen)이 고른 일을 대장간 규칙(Forge)과 여정(Campaign)에 전하고,
 * 강화가 되면 대장장이가 망치질하게 한다. 화면은 규칙을 모르고, 규칙은 화면을 모른다.
 */
export class ForgeCounter implements ForgeDesk {
  constructor(
    private readonly campaign: Campaign,
    private readonly forge: Forge,
    private readonly workshop: Workshop,
  ) {}

  get party(): readonly PartyMember[] {
    return this.campaign.party;
  }

  get supplies() {
    return this.campaign.supplies;
  }

  get maxLevel(): number {
    return this.forge.maxLevel;
  }

  price(member: PartyMember, slot: GearSlot): ForgeQuote | null {
    return this.forge.price(member, slot);
  }

  canUpgrade(member: PartyMember, slot: GearSlot): boolean {
    return this.forge.canUpgrade(member, slot, this.campaign.supplies);
  }

  upgrade(member: PartyMember, slot: GearSlot): string | null {
    const result = this.forge.upgrade(member, slot, this.campaign.supplies);
    if (!result.ok) return result.reason;
    this.workshop.hammer();
    return null;
  }

  switchWeapon(member: PartyMember): void {
    this.forge.switchWeapon(member);
  }

  rest(): void {
    this.campaign.rest();
  }
}
