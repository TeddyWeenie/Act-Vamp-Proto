import { Group } from 'three';
import { describe, expect, it } from 'vitest';
import type { FigureClip } from '../src/data/sprites';
import type { SpriteAnimator, WalkableSpace } from '../src/game/capabilities';
import type { CharacterController, MoveIntent } from '../src/game/control/controller';
import { StandIn } from '../src/game/entities/StandIn';
import { CardinalFacing } from '../src/game/logic/facing';
import { isoView } from '../src/game/logic/view';
import { screenDiagonals } from '../src/game/logic/formation';

const ISO = isoView();

class FakeSprite implements SpriteAnimator<FigureClip> {
  readonly root = new Group();
  clip: FigureClip = 'idle';
  finished = false;
  flash(): void {}
  play(clip: FigureClip): void {
    this.clip = clip;
  }
  setOpacity(): void {}
  leaveAfterimage(): void {}
  faceLeft(): void {}
  setPosition(): void {}
  update(): void {}
}

class Lead implements CharacterController {
  intent: MoveIntent | null = null;
  attack = false;
  moveIntent(): MoveIntent | null {
    return this.intent;
  }
  takeAttack(): boolean {
    const queued = this.attack;
    this.attack = false;
    return queued;
  }
  stop(): void {}
}

const openField: WalkableSpace = {
  move: (from, dir, distance) => ({ x: from.x + dir.x * distance, z: from.z + dir.z * distance }),
  clamp: (point) => ({ ...point }),
  heightAt: () => 0,
};

describe('한쪽 그림만 있는 적', () => {
  it('대각선 쪽을 보고 공격하면 그 대각선의 공격 그림을 쓴다', () => {
    const names: FigureClip[] = ['frAttack', 'flAttack', 'brAttack', 'blAttack'];
    screenDiagonals(ISO.azimuth).forEach((dir, i) => {
      const sprite = new FakeSprite();
      const lead = new Lead();
      const foe = new StandIn(
        sprite,
        { speed: 4, radius: 0.4, height: 2 },
        openField,
        lead,
        { x: 0, z: 0 },
        new CardinalFacing(ISO.azimuth),
      );
      foe.turnTo(dir);
      lead.attack = true;
      foe.update(0.1);
      foe.update(0.1);
      expect(sprite.clip).toBe(names[i]);
    });
  });
});
