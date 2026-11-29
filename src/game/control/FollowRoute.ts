import type { Vec2 } from '../logic/view';
import type { MoveIntent, MoveSource } from './controller';
import { GoTo } from './GoTo';

/** 정해 준 자리들을 차례로 거쳐 간다. 마지막 자리에 닿거나 도중에 막히면 끝난다. */
export class FollowRoute implements MoveSource {
  private readonly legs: GoTo[];
  private index = 0;
  private stopped = false;

  constructor(points: readonly Readonly<Vec2>[], pace = 1) {
    this.legs = points.map((point) => new GoTo(point, pace));
  }

  /** 다 갔거나 더 갈 수 없어서 멈췄는지. */
  get arrived(): boolean {
    return this.stopped || this.index >= this.legs.length;
  }

  moveIntent(from: Readonly<Vec2>): MoveIntent | null {
    while (!this.arrived) {
      const intent = this.legs[this.index]!.moveIntent(from);
      if (intent) return intent;
      this.index++;
    }
    return null;
  }

  /** 걷다 막혀서(또는 연출이 그만두게 해서) 멈춘다. 남은 자리로는 가지 않는다. */
  stop(): void {
    this.stopped = true;
  }
}
