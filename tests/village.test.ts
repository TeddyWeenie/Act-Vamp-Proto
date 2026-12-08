import { describe, expect, it } from 'vitest';
import { LORE, QUESTS } from '../src/data/chapter1';
import { ENCOUNTERS } from '../src/data/encounters';
import { CHRONICLE, GUIDE, PEOPLE } from '../src/data/journal';
import { HERO_SPECS, START_SUPPLIES } from '../src/data/party';
import { SAVE_LIMITS } from '../src/data/save';
import { giftMark, metMark, RIVERSIDE, RIVERSIDE_MARK, TOWNSFOLK } from '../src/data/townsfolk';
import { JournalBook } from '../src/game/story/JournalBook';
import { VillageWing } from '../src/game/story/VillageWing';
import type { DialogueScreen, ResultScreen } from '../src/game/story/screens';
import { SaveCodec } from '../src/progress/SaveCodec';
import { Campaign, type CampaignState } from '../src/story/Campaign';
import { Chronicle } from '../src/story/Chronicle';

/** 주민 파일 이름. 저장소에 실제로 있는 그림과 맞춰 본다. */
const SPRITE_FILES = Object.keys(import.meta.glob('../public/assets/sprites/npc-*/*.webp')).map((path) =>
  path.replace('../public', ''),
);

const folk = (id: string) => TOWNSFOLK.find((f) => f.id === id)!;

function setup() {
  const campaign = new Campaign(HERO_SPECS, START_SUPPLIES);
  const saves: CampaignState[] = [];
  const wing = new VillageWing(
    campaign,
    { dialogue: {} as DialogueScreen, result: {} as ResultScreen },
    { save: (c) => saves.push(c.save()) },
  );
  return { campaign, wing, saves };
}

/** 곁가지 전투를 이긴 것처럼 보상을 받는다. */
function winRiverside(campaign: Campaign): void {
  const battle = campaign.engage(ENCOUNTERS.riverside);
  Object.defineProperty(battle, 'phase', { value: 'victory' });
  campaign.claim(battle, ENCOUNTERS.riverside);
  campaign.mark(RIVERSIDE_MARK);
}

describe('마을 주민', () => {
  it('주민마다 그림 파일, 단계별 대사, 수첩 소개가 있다', () => {
    expect(TOWNSFOLK).toHaveLength(4);
    for (const f of TOWNSFOLK) {
      for (const clip of Object.values(f.sheet.clips)) expect(SPRITE_FILES).toContain(clip.url);
      for (const stage of [0, 1, 2, 3] as const) expect(f.talk[stage].length).toBeGreaterThan(0);
      expect(f.entry.title.length).toBeGreaterThan(0);
    }
  });

  it('처음 말을 걸면 만남과 선물을 적고 저장하며, 두 번째에는 선물이 없다', () => {
    const { campaign, wing, saves } = setup();
    const before = campaign.supplies.gold;
    const first = wing.lines(folk('merchant'));
    expect(first.at(-1)).toEqual(folk('merchant').gift!.line);
    expect(campaign.supplies.gold).toBe(before + 40);
    expect(campaign.has(metMark('merchant'))).toBe(true);
    expect(saves).toHaveLength(1);

    const second = wing.lines(folk('merchant'));
    expect(second).toEqual(folk('merchant').talk[0]);
    expect(campaign.supplies.gold).toBe(before + 40);
    expect(saves).toHaveLength(1);
  });

  it('진행 단계에 따라 다른 이야기를 한다', () => {
    const { campaign, wing } = setup();
    wing.lines(folk('bellkeep'));
    campaign.choose('human');
    expect(wing.lines(folk('bellkeep'))).toEqual(folk('bellkeep').talk[1]);
  });

  it('방앗간 아이의 선물은 곁가지 전투를 이긴 뒤에만 받는다', () => {
    const { campaign, wing } = setup();
    campaign.choose('wolf');
    const potions = campaign.supplies.potions;
    wing.lines(folk('millgirl'));
    expect(campaign.has(giftMark('millgirl'))).toBe(false);
    winRiverside(campaign);
    const after = campaign.supplies.potions;
    const lines = wing.lines(folk('millgirl'));
    expect(lines.at(-1)).toEqual(folk('millgirl').gift!.line);
    expect(campaign.supplies.potions).toBe(after + 1);
    expect(after).toBe(potions + ENCOUNTERS.riverside.reward.potions);
  });
});

describe('곁가지 전투', () => {
  it('이겨도 진행 단계는 그대로고 보상은 받는다', () => {
    const campaign = new Campaign(HERO_SPECS, START_SUPPLIES);
    campaign.choose('vampire');
    const gold = campaign.supplies.gold;
    winRiverside(campaign);
    expect(campaign.stage).toBe(1);
    expect(campaign.supplies.gold).toBe(gold + ENCOUNTERS.riverside.reward.gold);
  });

  it('적 수치는 첫 전투의 균열의 잔향과 같다', () => {
    const echo = ENCOUNTERS.sentinels.enemies[1];
    for (const enemy of ENCOUNTERS.riverside.enemies) {
      const { id: _a, startAp: _b, ...stats } = enemy;
      const { id: _c, startAp: _d, ...base } = echo;
      expect(stats).toEqual(base);
    }
  });

  it('이긴 일은 여정 기록에 한 줄로 남는다', () => {
    const chronicle = new Chronicle(CHRONICLE);
    const lines = chronicle.lines({
      stage: 2,
      choice: 'human',
      marks: [RIVERSIDE_MARK, metMark('innkeeper')],
    });
    expect(lines).toContain(RIVERSIDE.chronicle);
    expect(lines).toHaveLength(4);
  });
});

describe('표시의 저장', () => {
  it('표시는 저장과 불러오기를 거쳐 남는다', () => {
    const codec = new SaveCodec(SAVE_LIMITS);
    const campaign = new Campaign(HERO_SPECS, START_SUPPLIES);
    campaign.choose('human');
    campaign.mark(RIVERSIDE_MARK);
    const data = codec.decode(codec.encode(campaign.save()))!;
    const loaded = new Campaign(HERO_SPECS, START_SUPPLIES);
    loaded.load(data.campaign);
    expect(loaded.has(RIVERSIDE_MARK)).toBe(true);
  });

  it('표시가 없는 옛 저장도 읽고, 표시가 글자 목록이 아니면 버린다', () => {
    const codec = new SaveCodec(SAVE_LIMITS);
    const campaign = new Campaign(HERO_SPECS, START_SUPPLIES);
    const { marks: _m, ...old } = campaign.save();
    const text = (state: object) => JSON.stringify({ version: 2, savedAt: 'x', campaign: state });
    expect(codec.decode(text(old))?.campaign.marks).toEqual([]);
    expect(codec.decode(text({ ...old, marks: [3] }))).toBeNull();
  });

  it('수첩에는 만난 주민만 오른다', () => {
    const campaign = new Campaign(HERO_SPECS, START_SUPPLIES);
    const book = new JournalBook(campaign, new Chronicle(CHRONICLE), () => QUESTS[0], {
      people: PEOPLE,
      folk: TOWNSFOLK.map((f) => ({ id: f.id, ...f.entry })),
      world: LORE,
      guide: GUIDE,
    });
    const titles = () => book.pages()[1]!.entries.map((entry) => entry.title);
    expect(titles()).not.toContain(folk('innkeeper').entry.title);
    campaign.mark(metMark('innkeeper'));
    expect(titles()).toContain(folk('innkeeper').entry.title);
    expect(titles()).not.toContain(folk('merchant').entry.title);
  });
});
