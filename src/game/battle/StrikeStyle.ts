import type { BattleEffects } from '../capabilities';
import type { BattleActor } from './BattleActor';
import type { Beat } from './beats';

/** 무기를 휘두르기 시작해서 맞는 순간까지의 시간(초). 공격 그림의 네 번째 칸(초당 12칸)이다. */
export const STRIKE_LEAD = 0.25;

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

/** 근접 공격: 첫 대상 앞까지 달려가 휘두르고, 다 맞힌 뒤 제자리로 돌아온다. */
export class CloseStrike implements StrikeStyle {
  windUp(attacker: BattleActor, targets: readonly BattleActor[]): Beat[] {
    const target = targets[0];
    if (!target) return [];
    return [
      () => attacker.charge(target),
      () => {
        attacker.face(target);
        attacker.strike();
        return STRIKE_LEAD;
      },
    ];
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
  constructor(private readonly effects: BattleEffects) {}

  windUp(attacker: BattleActor, targets: readonly BattleActor[]): Beat[] {
    return [
      () => {
        attacker.strike();
        return STRIKE_LEAD;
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
