import type { BattleEffects, BurstKind, ScreenShaker, TimeFreeze } from '../capabilities';
import type { Vec2 } from '../logic/view';
import type { MendKind } from '../../battle/events';
import type { BattleActor, FoeActor } from './BattleActor';

/** 한 번 맞은 결과. 전투 규칙의 hit 일에 맞은 쪽이 쓰러졌는지를 더한 것이다. */
export interface HitReport {
  readonly hp: number;
  readonly bp: number;
  readonly broken: boolean;
  /** 이 한 방에 쓰러졌는지. */
  readonly felled: boolean;
}

/**
 * 맞은 무게. 무게마다 멈춤, 밀림, 번쩍임, 흔들림의 크기가 다르다.
 * 값 하나하나보다 무게끼리의 차이가 또렷해야 센 타격이 세 보인다.
 */
export type Weight = 'glance' | 'solid' | 'heavy';

interface Feel {
  /** 히트 스톱(초). */
  readonly stop: number;
  /** 넉백 거리(월드 단위). */
  readonly push: number;
  /** 하얗게 번쩍이는 시간(초). */
  readonly flash: number;
  /** 화면 흔들림(0~1). 자주 흔들면 어지럽고 덜 세 보여서 센 타격에만 쓴다. */
  readonly shake: number;
}

const FEELS: Readonly<Record<Weight, Feel>> = {
  glance: { stop: 0.03, push: 0.12, flash: 0.06, shake: 0 },
  solid: { stop: 0.07, push: 0.32, flash: 0.1, shake: 0 },
  heavy: { stop: 0.13, push: 0.6, flash: 0.14, shake: 0.55 },
};

/** 배리어를 깨거나 쓰러뜨리면 센 타격, 하나도 못 들어가면 스친 타격, 나머지는 보통 타격이다. */
export function weighHit(report: HitReport): Weight {
  if (report.broken || report.felled) return 'heavy';
  if (report.hp === 0 && report.bp === 0) return 'glance';
  return 'solid';
}

/** 무엇이 튈지: 배리어가 깨졌으면 유리 조각, 몸에 들어갔으면 종이 조각, 배리어에만 맞았으면 푸른 조각. */
export function burstFor(report: HitReport): BurstKind {
  if (report.broken) return 'shatter';
  if (report.hp > 0) return 'flesh';
  if (report.bp > 0) return 'barrier';
  return 'guard';
}

/** 맞는 순간을 보여 주는 것. 전투 장면은 어떻게 보여 주는지 모르고 이것에 맡긴다. */
export interface ImpactFeedback {
  land(target: BattleActor, report: HitReport, from: Readonly<Vec2>): void;
  /** 회복·배리어·방어가 찬 순간. 흡혈은 흡혈 연출이 따로 보여 준다. */
  restore(target: BattleActor, kind: MendKind): void;
  /** 쓰러진 적이 찢어진 종이로 흩어지며 사라진다. 맞는 순간의 넉백과 번쩍임이 끝난 뒤에 부른다. */
  dissolve(target: FoeActor): void;
}

/**
 * 맞는 순간의 손맛을 한데 모은다: 종이 조각이 튀고(이펙트), 세상이 잠깐 멈추고(히트 스톱),
 * 맞은 몸이 번쩍이며 밀려나고(넉백), 센 타격이면 화면이 흔들린다.
 */
export class ImpactDirector implements ImpactFeedback {
  constructor(
    private readonly effects: BattleEffects,
    private readonly clock: TimeFreeze,
    private readonly shaker: ScreenShaker,
  ) {}

  land(target: BattleActor, report: HitReport, from: Readonly<Vec2>): void {
    const feel = FEELS[weighHit(report)];
    const away = { x: target.position.x - from.x, z: target.position.z - from.z };
    this.effects.burst(target.chest, burstFor(report), away);
    this.clock.freeze(feel.stop);
    target.flinch(away, feel.push, feel.flash);
    if (feel.shake > 0) this.shaker.shake(feel.shake);
  }

  restore(target: BattleActor, kind: MendKind): void {
    if (kind !== 'drain') this.effects.mend(target.chest, kind);
  }

  dissolve(target: FoeActor): void {
    this.effects.vanish(target.chest, target.height);
    target.fallAway();
  }
}
