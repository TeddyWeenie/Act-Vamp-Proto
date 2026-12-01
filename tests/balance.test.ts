import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BALANCE,
  diffBalance,
  normalizeBalance,
  readPath,
  walkNumbers,
  withValue,
} from '../src/balance/BalanceSheet';
import { BalanceStore, type KeyValueStorage } from '../src/balance/BalanceStore';
import { BattleSimulator, type Scenario } from '../src/balance/sim/BattleSimulator';
import { observe } from '../src/balance/sim/observations';
import { PARTY_POLICIES } from '../src/balance/sim/policies';
import { SimRunner } from '../src/balance/sim/SimRunner';
import { Journey } from '../src/balance/sim/Journey';
import { FORGE_RULES } from '../src/data/forge';
import { FIELD_SECTIONS } from '../src/balance/ui/fields';
import { encounterSpecs, ENCOUNTERS } from '../src/data/encounters';
import { HERO_SPECS, heroSpecs, START_SUPPLIES } from '../src/data/party';
import { Campaign } from '../src/story/Campaign';

class MemoryStorage implements KeyValueStorage {
  readonly items = new Map<string, string>();
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
}

const FIRST: Scenario = { encounter: 'sentinels', choice: 'wolf', timeLimit: 180 };
const policy = (id: string) => PARTY_POLICIES.find((p) => p.id === id)!;

describe('수치 표', () => {
  it('게임이 쓰는 수치는 기본 표(balance.json)에서 만든 것과 같다', () => {
    expect(heroSpecs(DEFAULT_BALANCE).map((h) => [h.hp, h.bp, h.mp, h.atk, h.mag, h.def, h.spd])).toEqual(
      HERO_SPECS.map((h) => [h.hp, h.bp, h.mp, h.atk, h.mag, h.def, h.spd]),
    );
    expect(encounterSpecs(DEFAULT_BALANCE)).toEqual(ENCOUNTERS);
    expect(START_SUPPLIES).toEqual(DEFAULT_BALANCE.supplies);
  });

  it('시뮬레이터 화면에 표의 모든 숫자가 한 번씩 나온다', () => {
    const paths: string[] = [];
    walkNumbers(DEFAULT_BALANCE, '', (path) => paths.push(path));
    const shown = FIELD_SECTIONS.flatMap((s) => s.groups.flatMap((g) => g.fields.map((f) => f.path)));
    expect([...shown].sort()).toEqual([...paths].sort());
  });

  it('모르는 칸은 버리고, 빠지거나 숫자가 아닌 칸은 기본값으로 채운다', () => {
    const sheet = normalizeBalance({
      heroes: { wolf: { hp: 200, atk: 'many', extra: 3 } },
      encounters: { sentinels: { enemies: { e0: { atk: Infinity } } } },
      junk: true,
    });
    expect(sheet.heroes.wolf!.hp).toBe(200);
    expect(sheet.heroes.wolf!.atk).toBe(DEFAULT_BALANCE.heroes.wolf!.atk);
    expect(sheet.encounters.sentinels!.enemies.e0!.atk).toBe(22);
    expect('extra' in sheet.heroes.wolf!).toBe(false);
    expect('junk' in sheet).toBe(false);
    expect(diffBalance(sheet, DEFAULT_BALANCE)).toEqual(['heroes.wolf.hp']);
  });

  it('칸 하나를 바꾼 새 표를 만들고 원래 표는 그대로 둔다', () => {
    const next = withValue(DEFAULT_BALANCE, 'rules.battle.gaugeRate', 3);
    expect(readPath(next, 'rules.battle.gaugeRate')).toBe(3);
    expect(DEFAULT_BALANCE.rules.battle.gaugeRate).toBe(1.5);
    expect(withValue(DEFAULT_BALANCE, 'heroes.nobody.hp', 1)).toEqual(DEFAULT_BALANCE);
  });

  it('기술 설명의 숫자가 표를 따라 바뀐다', () => {
    let sheet = withValue(DEFAULT_BALANCE, 'heroes.vampire.skill.drainRatio', 0.25);
    sheet = withValue(sheet, 'heroes.human.support.amount', 60);
    sheet = withValue(sheet, 'rules.damage.guardRatio', 0.3);
    const [vampire, , human] = heroSpecs(sheet);
    expect(vampire!.commands[1]!.tip).toContain('25% 흡혈');
    expect(human!.commands[2]!.tip).toContain('HP 60 회복');
    expect(vampire!.commands[3]!.tip).toContain('70% 감소');
  });
});

describe('게임에 적용하기', () => {
  it('적용한 표를 저장했다가 그대로 읽고, 지우면 기본값으로 돌아간다', () => {
    const storage = new MemoryStorage();
    const store = new BalanceStore(storage);
    expect(store.hasOverride).toBe(false);
    expect(store.load()).toBe(DEFAULT_BALANCE);
    const tuned = withValue(DEFAULT_BALANCE, 'heroes.wolf.hp', 180);
    expect(store.save(tuned)).toBe(true);
    expect(store.hasOverride).toBe(true);
    expect(new BalanceStore(storage).load().heroes.wolf!.hp).toBe(180);
    store.clear();
    expect(store.load()).toBe(DEFAULT_BALANCE);
  });

  it('기본값과 같은 표는 따로 저장하지 않고, 망가진 저장은 무시한다', () => {
    const storage = new MemoryStorage();
    const store = new BalanceStore(storage);
    store.save(DEFAULT_BALANCE);
    expect(store.hasOverride).toBe(false);
    storage.setItem(BalanceStore.appliedKey, '{망가짐');
    expect(store.load()).toBe(DEFAULT_BALANCE);
  });

  it('바꾼 전투 규칙이 일행과 전투에 실제로 들어간다', () => {
    const fast = withValue(DEFAULT_BALANCE, 'rules.battle.gaugeRate', 3);
    const timeToReady = (sheet = DEFAULT_BALANCE) => {
      const campaign = new Campaign(heroSpecs(sheet), sheet.supplies, sheet.rules);
      const battle = campaign.engage(encounterSpecs(sheet).sentinels);
      let steps = 0;
      while (!battle.active) {
        battle.tick(0.1);
        steps += 1;
      }
      return steps;
    };
    expect(timeToReady(fast)).toBeLessThan(timeToReady());

    const sturdy = withValue(DEFAULT_BALANCE, 'rules.choice.barrier', 20);
    const campaign = new Campaign(heroSpecs(sturdy), sturdy.supplies, sturdy.rules);
    campaign.choose('wolf');
    expect(campaign.party[0]!.maxBp).toBe(DEFAULT_BALANCE.heroes.vampire!.bp + 20);
  });
});

describe('전투 시뮬레이터', () => {
  it('같은 씨앗이면 같은 결과가 나온다', () => {
    const sim = new BattleSimulator(DEFAULT_BALANCE);
    const a = sim.runOnce(FIRST, policy('random').create, 42, true);
    const b = sim.runOnce(FIRST, policy('random').create, 42, true);
    expect(a).toEqual(b);
    expect(a.log.at(-1)!.text).toContain('전투 끝');
  });

  it('지금 수치로는 익숙한 플레이가 첫 전투를 이기고, 방어만 하면 끝나지 않는다', () => {
    const sim = new BattleSimulator(DEFAULT_BALANCE);
    const win = sim.runOnce(FIRST, policy('tactician').create, 1);
    expect(win.outcome).toBe('victory');
    expect(win.partyTurns).toBeGreaterThan(0);
    expect(Object.values(win.dealt).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    expect(sim.runOnce(FIRST, policy('guard').create, 1).outcome).toBe('timeout');
  });

  it('적이 아주 세면 진다', () => {
    let sheet = DEFAULT_BALANCE;
    for (const id of ['e0', 'e1']) sheet = withValue(sheet, `encounters.sentinels.enemies.${id}.atk`, 400);
    const record = new BattleSimulator(sheet).runOnce(FIRST, policy('attack').create, 1);
    expect(record.outcome).toBe('defeat');
    expect(record.knockouts).toBe(3);
  });

  it('보스전은 첫 전투를 이기고 레벨이 오른 일행으로 싸운다', () => {
    const boss: Scenario = { ...FIRST, encounter: 'bellkeeper' };
    const record = new BattleSimulator(DEFAULT_BALANCE).runOnce(boss, policy('tactician').create, 1, true);
    expect(record.outcome).toBe('victory');
    expect(record.log.some((line) => line.text.includes('재의 종지기'))).toBe(true);
    // 첫 전투를 이길 수 없으면 보스전까지 가지 못한다.
    let hopeless = DEFAULT_BALANCE;
    for (const id of ['e0', 'e1'])
      hopeless = withValue(hopeless, `encounters.sentinels.enemies.${id}.atk`, 400);
    expect(new BattleSimulator(hopeless).runOnce(boss, policy('attack').create, 1).outcome).toBe('unreached');
  });

  it('제1장의 세 전투(첫 전투·곁가지·보스전)와 대장간 값이 모두 표에 있다', () => {
    expect(Object.keys(encounterSpecs(DEFAULT_BALANCE)).sort()).toEqual([
      'bellkeeper',
      'riverside',
      'sentinels',
    ]);
    expect(ENCOUNTERS.riverside.nextStage).toBeUndefined();
    expect(ENCOUNTERS.bellkeeper.nextStage).toBe(3);
    expect(FORGE_RULES).toEqual(DEFAULT_BALANCE.rules.forge);
  });

  it('곁가지 전투를 돌리면 첫 전투를 이긴 일행으로 싸운다', () => {
    const side: Scenario = { ...FIRST, encounter: 'riverside', route: { sidequest: false, forge: 'none' } };
    const record = new BattleSimulator(DEFAULT_BALANCE).runOnce(side, policy('tactician').create, 1, true);
    expect(record.outcome).toBe('victory');
    expect(record.log.some((line) => line.text.includes('균열의 잔향'))).toBe(true);
  });

  it('대장간은 가진 물자로 싼 강화부터 살 수 있는 만큼 사고, 고른 자리만 올린다', () => {
    const campaign = new Campaign(
      heroSpecs(DEFAULT_BALANCE),
      { gold: 500, shards: 20, potions: 0 },
      DEFAULT_BALANCE.rules,
    );
    const bought = new Journey({ sidequest: false, forge: 'weapons' }, FORGE_RULES).shop(campaign);
    expect(bought).toBeGreaterThan(3);
    expect(campaign.party.every((m) => m.gearLevel('armor') === 0)).toBe(true);
    expect(campaign.party.every((m) => m.gearLevel('weapon') >= 1)).toBe(true);
    // 더 살 수 있는 무기 강화가 남지 않는다.
    const left = new Journey({ sidequest: false, forge: 'weapons' }, FORGE_RULES).shop(campaign);
    expect(left).toBe(0);
    const none = new Campaign(heroSpecs(DEFAULT_BALANCE), START_SUPPLIES, DEFAULT_BALANCE.rules);
    expect(new Journey({ sidequest: true, forge: 'none' }, FORGE_RULES).shop(none)).toBe(0);
  });

  it('곁가지와 선물을 챙기면 보스전에 더 많은 물자·강화로 들어간다', () => {
    const plain = new Campaign(heroSpecs(DEFAULT_BALANCE), START_SUPPLIES, DEFAULT_BALANCE.rules);
    const rich = new Campaign(heroSpecs(DEFAULT_BALANCE), START_SUPPLIES, DEFAULT_BALANCE.rules);
    new Journey({ sidequest: false, forge: 'all' }, FORGE_RULES).collectGifts(plain, false);
    const journey = new Journey({ sidequest: true, forge: 'all' }, FORGE_RULES);
    journey.collectGifts(rich, false);
    journey.collectGifts(rich, true);
    expect(rich.supplies.potions).toBeGreaterThan(plain.supplies.potions);
    expect(rich.supplies.gold).toBeGreaterThan(plain.supplies.gold);
    const boss = (sidequest: boolean): Scenario => ({
      ...FIRST,
      encounter: 'bellkeeper',
      route: { sidequest, forge: 'all' },
    });
    for (const sidequest of [true, false]) {
      const record = new BattleSimulator(DEFAULT_BALANCE).runOnce(
        boss(sidequest),
        policy('tactician').create,
        3,
      );
      expect(record.outcome).toBe('victory');
    }
  });

  it('여러 판을 모아 비율과 평균을 내고, 눈에 띄는 점을 짚는다', async () => {
    const results = await new SimRunner().run(DEFAULT_BALANCE, {
      scenario: FIRST,
      policies: PARTY_POLICIES,
      runs: 20,
      seed: 1,
    });
    expect(results.map((r) => r.policy)).toEqual(PARTY_POLICIES.map((p) => p.id));
    for (const { summary } of results) {
      expect(summary.runs).toBe(20);
      const total = Object.values(summary.rates).reduce((a, b) => a + b, 0);
      expect(total).toBeCloseTo(1);
      expect(summary.histogram.reduce((a, b) => a + b.count, 0)).toBe(20);
    }
    const tactician = results.find((r) => r.policy === 'tactician')!.summary;
    expect(tactician.rates.victory).toBe(1);
    const share = Object.values(tactician.commandShare.vampire!).reduce((a, b) => a + b, 0);
    expect(share).toBeCloseTo(1);
    const notes = observe(results).map((n) => n.text);
    expect(notes.some((text) => text.includes('방어만'))).toBe(true);
  });
});
