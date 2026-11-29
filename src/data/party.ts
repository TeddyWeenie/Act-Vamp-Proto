import { ACTIVE_BALANCE } from '../balance/BalanceStore';
import type { BalanceSheet } from '../balance/BalanceSheet';
import type { HeroSpec } from '../battle/PartyMember';
import {
  BarrierBreak,
  BasicAttack,
  Guard,
  Mend,
  Overload,
  PiercingDrain,
  Potion,
  RallyBarrier,
} from '../battle/commands';

/** 수치 표에서 고칠 수 없는 아군의 소개: 이름, 역할, 장비. */
const PROFILES = {
  vampire: { name: '리시엔', role: '혈월의 귀족', weapon: '가문의 레이피어', armor: '벨벳 예복' },
  wolf: { name: '볼프', role: '철랑의 장교', weapon: '군용 대검', armor: '강철 장교복' },
  human: { name: '에다', role: '룬 기공사', weapon: '룬 캐스터', armor: '기공사의 코트' },
} as const;

export type HeroId = keyof typeof PROFILES;

/** 일행에 서는 순서. */
export const HERO_ORDER: readonly HeroId[] = ['vampire', 'wolf', 'human'];

const percent = (ratio: number): string => `${Math.round(ratio * 100)}%`;

/**
 * 수치 표 한 장으로 주인공 세 사람을 만든다. 역할은 관통(리시엔), 파쇄(볼프), 수복(에다)이다.
 * 기술의 종류와 이름은 여기서 정하고, 비용·계수·회복량 같은 숫자는 모두 표(src/data/balance.json)에서 온다.
 * 설명 문구의 숫자도 표에서 만들어, 수치를 고치면 설명이 함께 바뀐다.
 */
export function heroSpecs(sheet: BalanceSheet): HeroSpec[] {
  const { damage } = sheet.rules;
  const spec = (id: HeroId, commands: HeroSpec['commands']): HeroSpec => {
    const n = sheet.heroes[id]!;
    return {
      id,
      ...PROFILES[id],
      hp: n.hp,
      bp: n.bp,
      mp: n.mp,
      atk: n.atk,
      mag: n.mag,
      def: n.def,
      spd: n.spd,
      commands,
    };
  };
  const common = (id: HeroId) => {
    const n = sheet.heroes[id]!;
    return {
      attack: new BasicAttack(n.attack.mpGain),
      guard: new Guard(n.guard.barrier, damage.guardRatio),
      potion: new Potion(n.potion.amount),
    };
  };

  const v = sheet.heroes.vampire!;
  const w = sheet.heroes.wolf!;
  const h = sheet.heroes.human!;
  const cv = common('vampire');
  const cw = common('wolf');
  const ch = common('human');
  return [
    spec('vampire', [
      cv.attack,
      new PiercingDrain(
        '혈월 찌르기',
        v.skill.cost!,
        `배리어 관통 · 준 HP 피해의 ${percent(v.skill.drainRatio!)} 흡혈`,
        v.skill.attackRatio,
        v.skill.drainRatio,
      ),
      new RallyBarrier(
        '붉은 서약',
        v.support.cost!,
        `아군 전체 배리어 ${v.support.amount} 회복`,
        v.support.amount!,
      ),
      cv.guard,
      cv.potion,
    ]),
    spec('wolf', [
      cw.attack,
      new BarrierBreak(
        '강철 파쇄',
        w.skill.cost!,
        `배리어에 ${damage.breakerRatio}배 피해 · 파괴 시 행동 지연`,
        w.skill.bonus,
      ),
      new RallyBarrier(
        '군단의 포효',
        w.support.cost!,
        `아군 전체 배리어 ${w.support.amount} 회복 · 자신 방어`,
        w.support.amount!,
        true,
      ),
      cw.guard,
      cw.potion,
    ]),
    spec('human', [
      ch.attack,
      new Overload(
        '룬 과부하',
        h.skill.cost!,
        '적 전체 마법 피해 · 적의 행동 게이지 감소',
        h.skill.magicRatio,
        h.skill.weaponBonus,
        h.skill.gaugeDelay,
      ),
      new Mend(
        '수복 술식',
        h.support.cost!,
        `가장 위급한 동료 HP ${h.support.amount} 회복 · 전투불능 소생`,
        h.support.amount!,
      ),
      ch.guard,
      ch.potion,
    ]),
  ];
}

/** 이번에 켜진 게임이 쓰는 주인공 세 사람. 시뮬레이터에서 적용한 수치가 있으면 그것을 쓴다. */
export const HERO_SPECS: readonly HeroSpec[] = heroSpecs(ACTIVE_BALANCE);

/** 여정을 시작할 때 가진 물자. */
export const START_SUPPLIES = ACTIVE_BALANCE.supplies;

/** 이번에 켜진 게임이 쓰는 전투 규칙(게이지, 피해, 성장, 첫 선택의 보탬). */
export const BATTLE_RULES = ACTIVE_BALANCE.rules;
