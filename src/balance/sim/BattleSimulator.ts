import type { Battle } from '../../battle/Battle';
import type { EncounterSpec } from '../../data/encounters';
import type { Faction } from '../../data/chapter1';
import { ENCOUNTER_ORDER, encounterSpecs, isSideEncounter, type EncounterId } from '../../data/encounters';
import { heroSpecs } from '../../data/party';
import { Campaign } from '../../story/Campaign';
import type { BalanceSheet } from '../BalanceSheet';
import { BattleRecorder, type BattleRecord } from './BattleRecord';
import { DEFAULT_ROUTE, Journey, type Route } from './Journey';
import type { PartyPolicy } from './policies';
import { SeededRandom } from './Random';

/** 어떤 전투를 어떤 조건에서 돌릴지. */
export interface Scenario {
  readonly encounter: EncounterId;
  /** 오린 앞에서 고른 세력. null이면 고르지 않은 상태. */
  readonly choice: Faction | null;
  /** 게임 속 시간으로 이만큼 지나도 끝나지 않으면 시간 초과로 본다. */
  readonly timeLimit: number;
  /** 전투 사이에 하는 일(곁가지 전투·선물·대장간). 없으면 DEFAULT_ROUTE. */
  readonly route?: Route;
}

/** 게임의 한 프레임 길이(초) 범위. 판마다 조금씩 달라져, 적이 누구를 때릴지가 게임처럼 흔들린다. */
const FRAME_MIN = 1 / 75;
const FRAME_MAX = 1 / 45;
/** 앞 전투에서 지면 다시 해 보는 횟수(게임도 지면 그 자리에서 다시 한다). */
const RETRIES = 5;

/**
 * 수치 표 한 장으로 전투를 끝까지 돌려 본다. 게임과 똑같은 Campaign과 Battle을 쓰므로 결과가 게임 규칙과 같다.
 * 플레이어 대신 PartyPolicy가 명령을 고르고, 명령을 고르는 동안에는 게임처럼 시간이 멈춘다.
 * 뒤에 오는 전투는 앞 전투를 같은 방식으로 이기고 보상(경험치·회복약)을 받은 뒤에 시작한다.
 * 제1장 순서는 첫 전투 → (곁가지 전투) → 보스전이고, 사이에 주민 선물과 대장간 강화가 길(Route)에 따라 들어간다.
 */
export class BattleSimulator {
  constructor(private readonly sheet: BalanceSheet) {}

  /** 한 판을 돌린다. 같은 seed면 늘 같은 결과다. */
  runOnce(
    scenario: Scenario,
    makePolicy: (random: SeededRandom) => PartyPolicy,
    seed: number,
    keepLog = false,
  ): BattleRecord {
    const random = new SeededRandom(seed);
    const policy = makePolicy(random);
    const encounters = encounterSpecs(this.sheet);
    const campaign = new Campaign(heroSpecs(this.sheet), this.sheet.supplies, this.sheet.rules);
    if (scenario.choice) campaign.choose(scenario.choice);
    const route = scenario.route ?? DEFAULT_ROUTE;
    // 곁가지 전투 자체를 돌릴 때는 곁가지를 하는 길로 본다.
    const journey = new Journey(
      scenario.encounter === 'riverside' ? { ...route, sidequest: true } : route,
      this.sheet.rules.forge,
    );

    for (const earlier of ENCOUNTER_ORDER.slice(0, ENCOUNTER_ORDER.indexOf(scenario.encounter))) {
      if (isSideEncounter(earlier) && !journey.sidequest) continue;
      if (!this.winAhead(earlier, encounters[earlier], campaign, policy, random, scenario.timeLimit)) {
        const battle = campaign.engage(encounters[scenario.encounter]);
        return new BattleRecorder(battle, keepLog).finish('unreached');
      }
      this.between(earlier, campaign, journey);
    }
    if (scenario.encounter === 'bellkeeper') journey.shop(campaign);

    const battle = campaign.engage(encounters[scenario.encounter]);
    return this.fight(
      battle,
      campaign,
      policy,
      random,
      scenario.timeLimit,
      new BattleRecorder(battle, keepLog),
    );
  }

  /** 앞 전투를 이길 때까지(지면 그 자리에서 다시) 싸우고 보상을 받는다. 끝내 못 이기면 false. */
  private winAhead(
    id: EncounterId,
    spec: EncounterSpec,
    campaign: Campaign,
    policy: PartyPolicy,
    random: SeededRandom,
    timeLimit: number,
  ): boolean {
    const saved = campaign.save();
    for (let attempt = 0; attempt < RETRIES; attempt++) {
      const battle = campaign.engage(spec);
      const result = this.fight(
        battle,
        campaign,
        policy,
        random,
        timeLimit,
        new BattleRecorder(battle, false),
      );
      if (result.outcome === 'victory' && campaign.claim(battle, spec)) {
        if (isSideEncounter(id)) campaign.mark(`won:${id}`);
        return true;
      }
      campaign.load(saved);
    }
    return false;
  }

  /** 전투 뒤 다음 전투까지 마을에서 하는 일. */
  private between(id: EncounterId, campaign: Campaign, journey: Journey): void {
    if (id === 'sentinels') journey.collectGifts(campaign, false);
    if (id === 'riverside') journey.collectGifts(campaign, true);
  }

  private fight(
    battle: Battle,
    campaign: Campaign,
    policy: PartyPolicy,
    random: SeededRandom,
    timeLimit: number,
    recorder: BattleRecorder,
  ): BattleRecord {
    while (battle.phase === 'running') {
      const actor = battle.active;
      if (!actor) {
        if (battle.clock >= timeLimit) return recorder.finish('timeout');
        recorder.time(battle.tick(random.between(FRAME_MIN, FRAME_MAX)));
        continue;
      }
      const choice = policy.decide({
        actor,
        party: battle.party,
        enemies: battle.enemies.filter((enemy) => enemy.alive),
        potions: campaign.supplies.potions,
      });
      if (choice.target) battle.aim(choice.target);
      let result = battle.act(choice.command);
      // 고른 명령을 쓸 수 없으면(마력·회복약 부족) 기본 공격으로 바꾼다. 화면에서 막힌 버튼을 누른 것과 같다.
      if (!result.ok) result = battle.act('attack');
      if (result.ok) recorder.command(actor.id, result.command.id, result.command.name, result.events);
    }
    return recorder.finish(battle.phase === 'victory' ? 'victory' : 'defeat');
  }
}
