import type { SpriteAnimator, WalkableSpace } from '../capabilities';
import type { CharacterController } from '../control/controller';
import type { FacingRule } from '../logic/facing';
import type { Facing } from '../logic/movement';
import type { Vec2 } from '../logic/view';
import { DIAGONAL_ATTACK, type FigureClip } from '../../data/sprites';
import type { Stance } from '../states/characterStates';
import { Character, type CharacterBody } from './Character';
import { diagonalClipFor } from './diagonalClips';

export interface StandInOptions {
  /**
   * 대각선 네 방향 그림(3D 렌더 기본 동작·공격)을 쓰는지. 아이소메트릭 대형에서 켠다.
   * 켜면 한쪽 그림을 뒤집는 대신 늘 가장 가까운 대각선 그림을 쓴다. 그림 표에 대각선 동작이 있는 인물(적)만 켠다.
   */
  readonly diagonalArt?: boolean;
  /** 달려들기 전에 제자리에서 힘을 모으는 시간(초). 대쉬 그림(launchTime)에서 구한다. */
  readonly dashWindUp?: number;
}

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
    options: StandInOptions = {},
  ) {
    super(sprite, body, space, controller, start, facing);
    this.diagonalArt = options.diagonalArt ?? false;
    this.launchWindUp = options.dashWindUp ?? 0;
    // 그림은 한쪽 대기 그림('idle')으로 만들어 두므로, 대각선 그림을 쓰면 처음 나타날 때부터 그 대각선 대기 그림으로 바꿔 둔다.
    if (this.diagonalArt) this.show('idle');
  }

  private readonly diagonalArt: boolean;

  /** 대각선 쪽을 보고 공격할 때는 그 대각선의 공격 그림을 쓴다. 나머지 자세는 한쪽 그림 하나를 뒤집어 쓴다. */
  protected clipFor(stance: Stance, facing: Readonly<Facing>): FigureClip {
    if (this.diagonalArt) return diagonalClipFor(stance, facing, this.armed);
    if (stance === 'attack' && facing.diagonal) {
      const { back, left } = facing.diagonal;
      return DIAGONAL_ATTACK[`${back ? 'b' : 'f'}${left ? 'l' : 'r'}`];
    }
    if (stance === 'hurt') return 'idle';
    return stance === 'lunge' ? 'run' : stance;
  }
}
