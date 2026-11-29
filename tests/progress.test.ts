// @ts-nocheck 옛 규칙(rules.js)과 나란히 돌려 비교하는 검사라 타입 검사를 끈다.
import { describe, expect, it } from 'vitest';
import * as rules from '../src/core/rules.js';
import { ENCOUNTERS } from '../src/data/encounters';
import { FORGE_RULES } from '../src/data/forge';
import { HERO_SPECS, START_SUPPLIES } from '../src/data/party';
import { SAVE_LIMITS } from '../src/data/save';
import { Forge } from '../src/progress/Forge';
import { SaveCodec } from '../src/progress/SaveCodec';
import { SaveSlot } from '../src/progress/SaveSlot';
import { BrowserSaveStore, MemorySaveStore } from '../src/progress/SaveStore';
import { Campaign } from '../src/story/Campaign';

const SLOTS = ['weapon', 'armor'];
const fresh = () => new Campaign(HERO_SPECS, START_SUPPLIES);
const forge = () => new Forge(FORGE_RULES);
const codec = () => new SaveCodec(SAVE_LIMITS);

/** 옛 규칙의 일행과 새 일행이 장비·능력치까지 같은지 본다. */
function expectSameParty(old, campaign) {
  old.party.forEach((h, i) => {
    const m = campaign.party[i];
    expect([m.hp, m.bp, m.mp, m.maxHp, m.maxBp, m.maxMp, m.level, m.xp, m.def, m.mag]).toEqual([
      h.hp,
      h.bp,
      h.mp,
      h.maxHp,
      rules.totalBp(h),
      h.maxMp,
      h.level,
      h.xp,
      h.def,
      h.mag,
    ]);
    expect([m.attackPower, m.speed, m.weaponLevel, m.armorLevel, m.heavyWeapon]).toEqual([
      rules.totalAtk(h),
      rules.totalSpd(h),
      h.upgrade,
      h.armorUpgrade,
      h.loadout === 1,
    ]);
  });
  expect(campaign.supplies.save()).toEqual({ gold: old.gold, shards: old.shards, potions: old.potions });
}

/** 옛 검증 스크립트의 싸움 방식으로 두 규칙을 함께 끝까지 싸운다. */
function fightSideBySide(old, campaign, number, encounter) {
  rules.startBattle(old, number);
  const battle = campaign.engage(encounter);
  for (let i = 0; i < 20000 && old.phase === 'battle'; i++) {
    rules.tick(old, 0.05);
    battle.tick(0.05);
    if (old.active === null) continue;
    const h = old.party[old.active];
    let skill = 'skill';
    old.target = old.enemies.findIndex((e) => e.hp > 0);
    battle.aim(battle.enemies[old.target]);
    if (h.id === 'human' && old.party.some((p) => p.hp / p.maxHp < 0.5)) skill = 'support';
    if (h.id === 'wolf' && old.enemies[old.target].bp <= 0) skill = 'attack';
    if (h.mp < 12) skill = 'attack';
    expect(rules.action(old, skill).ok).toBe(true);
    expect(battle.act(skill).ok).toBe(true);
  }
  expect(old.phase).toBe('victory');
  expect(battle.phase).toBe('victory');
  rules.reward(old);
  expect(campaign.claim(battle, encounter)).toBe(true);
}

describe('룬 대장간: 장비 강화', () => {
  it.each(SLOTS)('%s를 +3까지 올리는 값과 결과가 옛 규칙과 같다', (slot) => {
    const old = rules.newGame();
    const campaign = fresh();
    old.gold = campaign.supplies.gold + 1000;
    old.shards = campaign.supplies.shards + 30;
    campaign.supplies.add({ gold: 1000, shards: 30 });
    const f = forge();
    for (let step = 0; step < 4; step++) {
      for (let i = 0; i < 3; i++) {
        const a = rules.enhance(old, i, slot);
        const b = f.upgrade(campaign.party[i], slot, campaign.supplies);
        expect(b.ok).toBe(a.ok);
      }
      expectSameParty(old, campaign);
    }
    expect(campaign.party.every((m) => m.gearLevel(slot) === 3)).toBe(true);
  });

  it('값은 은화 50 + 단계×40, 혈정석 2 + 단계이고, +3이면 더 올릴 수 없다', () => {
    const campaign = fresh();
    campaign.supplies.add({ gold: 1000, shards: 20 });
    const f = forge();
    const lucien = campaign.party[0];
    expect(f.price(lucien, 'weapon')).toEqual({ gold: 50, shards: 2 });
    f.upgrade(lucien, 'weapon', campaign.supplies);
    expect(f.price(lucien, 'weapon')).toEqual({ gold: 90, shards: 3 });
    f.upgrade(lucien, 'weapon', campaign.supplies);
    f.upgrade(lucien, 'weapon', campaign.supplies);
    expect(f.price(lucien, 'weapon')).toBeNull();
    expect(f.canUpgrade(lucien, 'weapon', campaign.supplies)).toBe(false);
    const before = campaign.save();
    expect(f.upgrade(lucien, 'weapon', campaign.supplies)).toEqual({
      ok: false,
      reason: '+3까지 강화할 수 있습니다.',
    });
    expect(campaign.save()).toEqual(before);
  });

  it('은화나 혈정석이 모자라면 아무것도 바뀌지 않는다', () => {
    const f = forge();
    for (const gain of [{ gold: -180 }, { shards: -5 }]) {
      const campaign = fresh();
      campaign.supplies.add(gain);
      const before = campaign.save();
      expect(f.canUpgrade(campaign.party[1], 'armor', campaign.supplies)).toBe(false);
      expect(f.upgrade(campaign.party[1], 'armor', campaign.supplies)).toEqual({
        ok: false,
        reason: '은화 또는 혈정석이 부족합니다.',
      });
      expect(campaign.save()).toEqual(before);
    }
  });

  it('방어구를 올리면 늘어난 한도만큼 배리어도 바로 채워진다', () => {
    const campaign = fresh();
    const wolf = campaign.party[1];
    wolf.takeDamage(30);
    const bp = wolf.bp;
    forge().upgrade(wolf, 'armor', campaign.supplies);
    expect(wolf.maxBp).toBe(58 + 8);
    expect(wolf.bp).toBe(bp + 8);
  });

  it('무기를 중량형으로 바꾸면 공격 +7, 민첩 −3이고 다시 바꾸면 돌아온다', () => {
    const old = rules.newGame();
    const campaign = fresh();
    const f = forge();
    old.party[2].loadout = 1;
    f.switchWeapon(campaign.party[2]);
    expectSameParty(old, campaign);
    expect(campaign.party[2].attackPower).toBe(18 + 7);
    expect(campaign.party[2].speed).toBe(16 - 3);
    f.switchWeapon(campaign.party[2]);
    expect(campaign.party[2].heavyWeapon).toBe(false);
    expect(campaign.party[2].attackPower).toBe(18);
  });
});

describe('야영', () => {
  it('값 없이 모두의 생명력, 배리어, 마력을 채운다(옛 규칙과 같음)', () => {
    const old = rules.newGame();
    const campaign = fresh();
    rules.choose(old, 'wolf');
    campaign.choose('wolf');
    old.party.forEach((h) => {
      h.hp = 3;
      h.bp = 0;
      h.mp = 1;
    });
    campaign.party.forEach((m) => {
      m.takeDamage(m.hp - 3, 'pierce');
      m.takeDamage(1000, 'breaker');
      m.spendMp(m.mp - 1);
    });
    expectSameParty(old, campaign);
    rules.rest(old);
    campaign.rest();
    expectSameParty(old, campaign);
  });
});

describe('제1장 성장 흐름 전체', () => {
  it.each(['human', 'wolf', 'vampire'])(
    '선택(%s) → 첫 전투 → 강화 → 야영 → 보스전까지 옛 규칙과 같다',
    (choice) => {
      const old = rules.newGame();
      const campaign = fresh();
      const f = forge();
      rules.choose(old, choice);
      campaign.choose(choice);
      fightSideBySide(old, campaign, 1, ENCOUNTERS.sentinels);
      expectSameParty(old, campaign);
      for (let i = 0; i < 3; i++) {
        expect(f.upgrade(campaign.party[i], 'weapon', campaign.supplies).ok).toBe(rules.enhance(old, i).ok);
      }
      rules.rest(old);
      campaign.rest();
      expectSameParty(old, campaign);
      fightSideBySide(old, campaign, 2, ENCOUNTERS.bellkeeper);
      expectSameParty(old, campaign);
      expect(campaign.stage).toBe(3);
      expect(old.ending).toBe(true);
    },
  );
});

describe('저장과 이어하기', () => {
  /** 강화와 무기 교체까지 마친, 저장해 볼 만한 여정. */
  function journey() {
    const campaign = fresh();
    campaign.choose('vampire');
    const f = forge();
    f.upgrade(campaign.party[0], 'weapon', campaign.supplies);
    f.upgrade(campaign.party[1], 'armor', campaign.supplies);
    f.switchWeapon(campaign.party[1]);
    campaign.party[2].takeDamage(20, 'pierce');
    return campaign;
  }

  it('저장한 여정을 새 게임에 불러오면 수치와 장비가 그대로다', () => {
    const store = new MemorySaveStore();
    const slot = new SaveSlot(codec(), store, () => new Date('2026-11-29T05:00:00Z'));
    const campaign = journey();
    expect(slot.hasSave).toBe(false);
    slot.save(campaign);
    expect(slot.hasSave).toBe(true);
    expect(slot.peek()?.savedAt).toBe('2026-11-29T05:00:00.000Z');

    const next = fresh();
    expect(slot.restore(next)).toBe(true);
    expect(next.save()).toEqual(campaign.save());
    expect(next.party[1].heavyWeapon).toBe(true);
    expect(next.party[1].maxBp).toBe(58 + 8);
    expect(next.party[0].attackPower).toBe(22 + 4);
    expect(next.choice).toBe('vampire');
    expect(next.stage).toBe(1);
  });

  it('깨졌거나 다른 형식의 저장은 버리고, 불러오기는 아무것도 바꾸지 않는다', () => {
    const good = JSON.parse(codec().encode(journey().save()));
    const broken = [
      '{bad',
      '',
      'null',
      JSON.stringify({ ...good, version: 1 }),
      rules.serialize(rules.newGame()), // 3D 프로토타입 때 저장
      JSON.stringify({ ...good, campaign: { ...good.campaign, stage: 4 } }),
      JSON.stringify({ ...good, campaign: { ...good.campaign, stage: 1.5 } }),
      JSON.stringify({ ...good, campaign: { ...good.campaign, choice: 'dragon' } }),
      JSON.stringify({ ...good, campaign: { ...good.campaign, choice: null } }),
      JSON.stringify({
        ...good,
        campaign: { ...good.campaign, supplies: { gold: -1, shards: 0, potions: 0 } },
      }),
      JSON.stringify({ ...good, campaign: { ...good.campaign, party: good.campaign.party.slice(0, 2) } }),
      JSON.stringify({
        ...good,
        campaign: { ...good.campaign, party: [...good.campaign.party].reverse() },
      }),
    ];
    const member = (patch) =>
      JSON.stringify({
        ...good,
        campaign: {
          ...good.campaign,
          party: [{ ...good.campaign.party[0], ...patch }, ...good.campaign.party.slice(1)],
        },
      });
    broken.push(
      member({ level: 0 }),
      member({ level: 100 }),
      member({ weaponLevel: 4 }),
      member({ armorLevel: 1.5 }),
      member({ maxHp: 0 }),
      member({ hp: Number.NaN }),
      member({ atk: 'many' }),
      member({ heavy: 1 }),
    );
    for (const text of broken) {
      const slot = new SaveSlot(codec(), new MemorySaveStore(text));
      const campaign = fresh();
      const before = campaign.save();
      expect(slot.peek()).toBeNull();
      expect(slot.restore(campaign)).toBe(false);
      expect(campaign.save()).toEqual(before);
    }
  });

  it('한도를 넘는 생명력·배리어·마력은 한도로 깎아 불러온다(옛 규칙과 같음)', () => {
    const good = JSON.parse(codec().encode(journey().save()));
    good.campaign.party[0] = { ...good.campaign.party[0], hp: 999, bp: 999, mp: 999 };
    const campaign = fresh();
    expect(new SaveSlot(codec(), new MemorySaveStore(JSON.stringify(good))).restore(campaign)).toBe(true);
    const lucien = campaign.party[0];
    expect([lucien.hp, lucien.bp, lucien.mp]).toEqual([lucien.maxHp, lucien.maxBp, lucien.maxMp]);
  });

  it('새 여정을 시작하면 저장을 지운다', () => {
    const slot = new SaveSlot(codec(), new MemorySaveStore());
    slot.save(journey());
    slot.clear();
    expect(slot.hasSave).toBe(false);
  });

  it('브라우저 저장소가 막혀 있어도 게임을 멈추지 않는다', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const slot = new SaveSlot(codec(), new BrowserSaveStore(blocked, 'k'));
    expect(() => slot.save(journey())).not.toThrow();
    expect(slot.hasSave).toBe(false);
    expect(() => slot.clear()).not.toThrow();
  });
});
