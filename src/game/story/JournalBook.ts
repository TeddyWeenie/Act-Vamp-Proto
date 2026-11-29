import type { Campaign } from '../../story/Campaign';
import type { Chronicle } from '../../story/Chronicle';
import { metMark } from '../../data/townsfolk';
import type { JournalEntry, JournalPage, QuestContent } from './screens';

/** 수첩에 담을 변하지 않는 글(인물 소개, 세계 설정, 조작 안내). */
export interface JournalLore {
  readonly people: readonly JournalEntry[];
  /** 마을 주민. 만난 사람만 쪽에 오른다. */
  readonly folk?: readonly (JournalEntry & { readonly id: string })[];
  readonly world: readonly JournalEntry[];
  readonly guide: readonly JournalEntry[];
}

/**
 * 여행 수첩의 쪽들을 엮는다. 펼 때마다 지금 여정(단계, 일행, 물자)으로 「여정 기록」 쪽을 새로 쓴다.
 * 화면을 모르므로 브라우저 없이 검사한다.
 */
export class JournalBook {
  constructor(
    private readonly campaign: Campaign,
    private readonly chronicle: Chronicle,
    private readonly quest: () => QuestContent,
    private readonly lore: JournalLore,
  ) {}

  pages(): JournalPage[] {
    return [
      { id: 'log', label: '여정 기록', entries: this.log() },
      {
        id: 'world',
        label: '세계와 인물',
        entries: [...this.lore.people, ...this.met(), ...this.lore.world],
      },
      { id: 'guide', label: '안내', entries: this.lore.guide },
    ];
  }

  /** 만난 주민의 소개. */
  private met(): JournalEntry[] {
    return (this.lore.folk ?? [])
      .filter((folk) => this.campaign.has(metMark(folk.id)))
      .map(({ title, sub, body }) => ({ title, sub, body }));
  }

  private log(): JournalEntry[] {
    const quest = this.quest();
    const { party, supplies } = this.campaign;
    return [
      { title: '지금 할 일', sub: quest.title, body: `${quest.text}\n▸ ${quest.objective}` },
      { title: '지나온 일', body: this.chronicle.lines(this.campaign.save()).join('\n') },
      {
        title: '일행',
        body: party
          .map(
            (member) =>
              `${member.name} Lv.${member.level} · ${member.heavyWeapon ? '중량형 ' : ''}${member.weapon} +${member.weaponLevel} · ${member.armor} +${member.armorLevel}`,
          )
          .join('\n'),
      },
      {
        title: '물자',
        body: `은화 ${supplies.gold} · 혈정석 ${supplies.shards} · 회복약 ${supplies.potions}`,
      },
    ];
  }
}
