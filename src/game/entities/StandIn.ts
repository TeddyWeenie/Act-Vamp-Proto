import type { SpriteAnimator, WalkableSpace } from '../capabilities';
import type { CharacterController } from '../control/controller';
import type { FacingRule } from '../logic/facing';
import type { Facing } from '../logic/movement';
import type { Vec2 } from '../logic/view';
import { DIAGONAL_ATTACK, type FigureClip } from '../../data/sprites';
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

  /** 대각선 쪽을 보고 공격할 때는 그 대각선의 공격 그림을 쓴다. 나머지 자세는 한쪽 그림 하나를 뒤집어 쓴다. */
  protected clipFor(stance: Stance, facing: Readonly<Facing>): FigureClip {
    if (stance === 'attack' && facing.diagonal) {
      const { back, left } = facing.diagonal;
      return DIAGONAL_ATTACK[`${back ? 'b' : 'f'}${left ? 'l' : 'r'}`];
    }
    if (stance === 'hurt') return 'idle';
    return stance === 'lunge' ? 'run' : stance;
  }
}
