import type { SoundCue } from '../data/audio';
import type { BattleEffects, BurstKind, Flight, MendEffect } from '../game/capabilities';
import type { Vec2, Vec3 } from '../game/logic/view';
import type { Soundtrack } from './Soundtrack';

const BURST_SOUNDS: Readonly<Record<BurstKind, SoundCue>> = {
  flesh: 'hitFlesh',
  barrier: 'hitBarrier',
  shatter: 'shatter',
  guard: 'guard',
  rune: 'runeHit',
};

const MEND_SOUNDS: Readonly<Record<MendEffect, SoundCue>> = {
  hp: 'heal',
  barrier: 'barrierUp',
  guard: 'guard',
};

/**
 * 전투 이펙트에 소리를 입힌다(장식자). 그림은 안쪽 이펙트가 그대로 그리고, 이 클래스는 같은 순간에 소리만 더한다.
 * 그래서 이펙트를 그리는 쪽도, 이펙트를 부르는 전투 연출도 소리를 모른다.
 */
export class SoundingEffects implements BattleEffects {
  constructor(
    private readonly inner: BattleEffects,
    private readonly sound: Soundtrack,
  ) {}

  burst(at: Readonly<Vec3>, kind: BurstKind, away: Readonly<Vec2>): void {
    this.sound.cue(BURST_SOUNDS[kind]);
    this.inner.burst(at, kind, away);
  }

  /** 쏠 때 시전음, 닿을 때 터지는 소리. 닿는 순간은 탄을 지켜보는 쪽이 landed를 읽을 때 알아챈다. */
  launch(from: Readonly<Vec3>, to: Readonly<Vec3>): Flight {
    this.sound.cue('runeCast');
    return new HeardFlight(this.inner.launch(from, to), () => this.sound.cue('runeHit'));
  }

  bloodMoon(at: Readonly<Vec3>): void {
    this.sound.cue('bloodMoon');
    this.inner.bloodMoon(at);
  }

  drain(from: Readonly<Vec3>, to: Readonly<Vec3>): Flight {
    this.sound.cue('drain');
    return this.inner.drain(from, to);
  }

  toll(at: Readonly<Vec3>): void {
    this.sound.cue('toll');
    this.inner.toll(at);
  }

  /** 달려드는 소리는 발걸음이 맡으므로 그림만 띄운다. */
  dash(at: Readonly<Vec3>, toward: Readonly<Vec2>): void {
    this.inner.dash(at, toward);
  }

  slash(at: Readonly<Vec3>, away: Readonly<Vec2>): void {
    this.sound.cue('slash');
    this.inner.slash(at, away);
  }

  mend(at: Readonly<Vec3>, kind: MendEffect): void {
    this.sound.cue(MEND_SOUNDS[kind]);
    this.inner.mend(at, kind);
  }

  vanish(at: Readonly<Vec3>, size: number): void {
    this.sound.cue('tear');
    this.inner.vanish(at, size);
  }
}

/** 처음으로 닿았다고 읽히는 순간에 한 번 알린다. */
class HeardFlight implements Flight {
  private heard = false;

  constructor(
    private readonly inner: Flight,
    private readonly onLand: () => void,
  ) {}

  get landed(): boolean {
    const landed = this.inner.landed;
    if (landed && !this.heard) {
      this.heard = true;
      this.onLand();
    }
    return landed;
  }
}
