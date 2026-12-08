import type { BattleEffects, Flight } from '../capabilities';
import type { BattleActor } from './BattleActor';
import type { Beat, Hold } from './beats';

/** 무기를 휘두르기 시작해서 맞는 순간까지의 시간(초). 공격 그림의 네 번째 칸(초당 12칸)이다. */
export const STRIKE_LEAD = 0.25;
/** 혈월 찌르기에서 초승달이 떠오르는 때(휘두르기 시작부터 맞는 순간까지 중 이 비율). */
const MOON_RISE = 0.4;

/** 공격하는 방식의 이름. 장면 자료는 이 이름만 적고, 이야기가 알맞은 방식을 짝지어 준다. */
export type Reach = 'close' | 'far';

/**
 * 공격 한 번을 어떻게 보여 줄지 정하는 방식. 맞는 순간과 그 결과(숫자, 넉백)는 전투 장면이 맡고,
 * 방식은 그 앞(다가가기, 쏘기)과 뒤(돌아오기)만 정한다. 새 방식(돌진기, 연타)은 이 약속을 지키는 클래스를 더하면 된다.
 */
export interface StrikeStyle {
  /** 맞는 순간까지의 연출. 마지막 토막이 끝나는 때가 첫 대상이 맞는 때다. */
  windUp(attacker: BattleActor, targets: readonly BattleActor[]): Beat[];
  /** 다 맞힌 뒤 제자리로 돌아오는 연출. */
  followThrough(attacker: BattleActor): Beat[];
}

/** 근접 공격: 첫 대상 앞까지 달려가 휘두르고, 다 맞힌 뒤 제자리로 돌아온다. 효과를 받으면 맞는 순간 베기 자국을 남긴다. */
export class CloseStrike implements StrikeStyle {
  constructor(
    private readonly effects: BattleEffects | null = null,
    /** 휘두르기 시작해서 맞는 순간까지(초). 키 포즈로 만든 공격은 그 그림의 임팩트 칸에 맞춘다. */
    private readonly lead = STRIKE_LEAD,
    /** 달려들 때의 흙먼지·속도선. 베기 자국을 아직 붙이지 않은 인물도 달려드는 효과는 받는다. */
    private readonly dashEffects: BattleEffects | null = effects,
  ) {}

  windUp(attacker: BattleActor, targets: readonly BattleActor[]): Beat[] {
    const target = targets[0];
    if (!target) return [];
    const beats: Beat[] = [
      () => {
        dashOff(this.dashEffects, attacker, target);
        return attacker.charge(target);
      },
      () => {
        attacker.face(target);
        attacker.strike();
        return this.lead;
      },
    ];
    const effects = this.effects;
    if (effects) {
      beats.push(() => {
        const away = {
          x: target.position.x - attacker.position.x,
          z: target.position.z - attacker.position.z,
        };
        effects.slash(target.chest, away);
        return 0;
      });
    }
    return beats;
  }

  followThrough(attacker: BattleActor): Beat[] {
    return [
      () => attacker.retreat(),
      () => {
        attacker.standBack();
        return 0;
      },
    ];
  }
}

/** 원거리 공격: 제자리에서 술식을 그리고, 대상마다 룬 탄을 하나씩 날려 모두 닿으면 맞는다. */
export class CastStrike implements StrikeStyle {
  constructor(
    private readonly effects: BattleEffects,
    /** 쏘기 시작해서 탄이 나가는 순간까지(초). 키 포즈로 만든 발사 그림은 그 그림의 발사 칸에 맞춘다. */
    private readonly lead = STRIKE_LEAD,
  ) {}

  windUp(attacker: BattleActor, targets: readonly BattleActor[]): Beat[] {
    return [
      () => {
        attacker.strike();
        return this.lead;
      },
      () => {
        const flights = targets.map((target) => this.effects.launch(attacker.muzzle, target.chest));
        return {
          get done() {
            return flights.every((flight) => flight.landed);
          },
        };
      },
    ];
  }

  followThrough(): Beat[] {
    return [];
  }
}

/** 달려들기 시작하는 자리에 흙먼지와 속도선을 띄운다. 효과가 없으면 아무것도 하지 않는다. */
function dashOff(effects: BattleEffects | null, attacker: BattleActor, target: BattleActor): void {
  if (!effects) return;
  effects.dash(attacker.feet, {
    x: target.position.x - attacker.position.x,
    z: target.position.z - attacker.position.z,
  });
}

/** 기다림 하나: 효과가 다 닿을 때까지. */
function untilLanded(flight: Flight): Hold {
  return {
    get done() {
      return flight.landed;
    },
  };
}

/**
 * 리시엔의 고유 기술 「혈월 찌르기」. 달려가 찌르는 순간 대상 뒤에 붉은 초승달이 떠오르고 세 번 엇갈린 베기 자국이 남는다.
 * 제자리로 돌아온 뒤, 찌른 자리에서 붉은 기운이 리시엔에게 빨려 들어간다(흡혈). 그 뒤에 회복한 숫자가 뜬다.
 */
export class BloodMoonThrust implements StrikeStyle {
  private readonly close = new CloseStrike();
  /** 찌른 대상. 돌아온 뒤 기운이 여기서 날아온다. 한 번에 한 공격만 연출하므로 하나만 기억한다. */
  private target: BattleActor | null = null;

  constructor(private readonly effects: BattleEffects) {}

  windUp(attacker: BattleActor, targets: readonly BattleActor[]): Beat[] {
    const target = targets[0];
    this.target = target ?? null;
    if (!target) return [];
    return [
      () => {
        dashOff(this.effects, attacker, target);
        return attacker.charge(target);
      },
      () => {
        attacker.face(target);
        attacker.strike();
        return STRIKE_LEAD * MOON_RISE;
      },
      () => {
        this.effects.bloodMoon(target.chest);
        return STRIKE_LEAD * (1 - MOON_RISE);
      },
    ];
  }

  followThrough(attacker: BattleActor): Beat[] {
    const target = this.target;
    this.target = null;
    const back = this.close.followThrough(attacker);
    if (!target) return back;
    return [...back, () => untilLanded(this.effects.drain(target.chest, attacker.chest))];
  }
}

/**
 * 재의 종지기의 철퇴 내려치기. 달려가 내려친 자리에서 잿빛 충격 고리가 퍼지고 불티가 튄다.
 * 맞는 순간과 같은 박자에 고리가 퍼지도록 내려치는 칸(네 번째)에 맞춘다.
 */
export class BellSlam implements StrikeStyle {
  private readonly close: CloseStrike;

  constructor(
    private readonly effects: BattleEffects,
    /** 내려치기 시작해서 맞는 순간까지(초). 키 포즈 공격 그림은 그 그림의 임팩트 칸에 맞춘다. */
    lead = STRIKE_LEAD,
  ) {
    this.close = new CloseStrike(null, lead, effects);
  }

  windUp(attacker: BattleActor, targets: readonly BattleActor[]): Beat[] {
    const target = targets[0];
    if (!target) return [];
    return [
      ...this.close.windUp(attacker, targets),
      () => {
        this.effects.toll(target.feet);
        return 0;
      },
    ];
  }

  followThrough(attacker: BattleActor): Beat[] {
    return this.close.followThrough(attacker);
  }
}
