import type { SpriteAnimator, WalkableSpace } from '../capabilities';
import type { CharacterController } from '../control/controller';
import type { FacingRule } from '../logic/facing';
import type { Facing } from '../logic/movement';
import type { Vec2 } from '../logic/view';
import type { FigureClip } from '../../data/sprites';
import type { Stance } from '../states/characterStates';
import { Character, type CharacterBody } from './Character';

/**
 * 방향별 그림 없이 자세 하나에 그림 하나를 쓰는 인물. 한쪽을 보는 그림만 있는 적이 이것으로 선다.
 * 주인공과 같은 Character라서 걷기, 충돌, 가림, 조종을 똑같이 물려받는다.
 */
export class StandIn extends Character<FigureClip> {
  constructor(
    sprite: SpriteAnimator<FigureClip>,
    body: CharacterBody,
    space: WalkableSpace,
    controller: CharacterController,
    start: Readonly<Vec2>,
    facing: FacingRule,
  ) {
    super(sprite, body, space, controller, start, facing);
  }

  protected clipFor(stance: Stance, _facing: Readonly<Facing>): FigureClip {
    return stance === 'hurt' ? 'idle' : stance;
  }
}
