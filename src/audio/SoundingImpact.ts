import type { MendKind } from '../battle/events';
import type { BattleActor, FoeActor } from '../game/battle/BattleActor';
import type { HitReport, ImpactFeedback } from '../game/battle/Impact';
import type { Vec2 } from '../game/logic/view';
import type { Soundtrack } from './Soundtrack';

/** 맞는 순간의 손맛에, 쓰러지는 소리를 더한다(장식자). 맞는 소리 자체는 이펙트 쪽(SoundingEffects)이 낸다. */
export class SoundingImpact implements ImpactFeedback {
  constructor(
    private readonly inner: ImpactFeedback,
    private readonly sound: Soundtrack,
  ) {}

  land(target: BattleActor, report: HitReport, from: Readonly<Vec2>): void {
    this.inner.land(target, report, from);
    if (report.felled) this.sound.cue('knockout');
  }

  restore(target: BattleActor, kind: MendKind): void {
    this.inner.restore(target, kind);
  }

  dissolve(target: FoeActor): void {
    this.inner.dissolve(target);
  }
}
