import type { CardinalClip, DiagonalAttackClip } from '../../data/sprites';
import type { WalkableSpace, SpriteAnimator } from '../capabilities';
import type { CharacterController } from '../control/controller';
import { CardinalFacing, type FacingRule } from '../logic/facing';
import type { Facing } from '../logic/movement';
import type { Vec2 } from '../logic/view';
import type { Stance } from '../states/characterStates';
import { Character, type CharacterBody } from './Character';

interface DirectionClips {
  readonly front: CardinalClip;
  readonly back: CardinalClip;
  readonly left: CardinalClip;
  readonly right: CardinalClip;
}

const CLIPS: Readonly<Record<Stance, DirectionClips>> = {
  idle: { front: 'frontIdle', back: 'backIdle', left: 'leftIdle', right: 'rightIdle' },
  walk: { front: 'frontWalk', back: 'backWalk', left: 'leftWalk', right: 'rightWalk' },
  attack: { front: 'frontAttack', back: 'backAttack', left: 'leftAttack', right: 'rightAttack' },
  // 맞는 그림은 전투에서 서는 방향(오른쪽, 적 쪽)만 그렸다. 다른 방향에서는 움찔하지 않는다(winces).
  hurt: { front: 'frontIdle', back: 'backIdle', left: 'leftIdle', right: 'rightHurt' },
  // 달리기는 전투에서 맞은편으로 달려들고 돌아올 때만 쓰므로 옆모습만 그렸다. 앞뒤로 달릴 때는 걷기 그림이다.
  run: { front: 'frontWalk', back: 'backWalk', left: 'leftRun', right: 'rightRun' },
};

/** [앞|뒤][오른쪽|왼쪽] 대각선의 공격 그림. */
const DIAGONAL_ATTACKS: readonly (readonly DiagonalAttackClip[])[] = [
  ['frAttack', 'flAttack'],
  ['brAttack', 'blAttack'],
];

/**
 * 앞, 뒤, 왼쪽, 오른쪽 그림을 따로 쓰는 주인공. 위아래좌우 네 방향을 본다.
 * 옆모습을 뒤집어 쓰지 않으므로 무기를 든 손이 방향이나 동작에 따라 바뀌지 않는다.
 */
export class CardinalHero extends Character<CardinalClip> {
  constructor(
    sprite: SpriteAnimator<CardinalClip>,
    body: CharacterBody,
    space: WalkableSpace,
    controller: CharacterController,
    start: Readonly<Vec2>,
    facing: FacingRule = new CardinalFacing(),
    /** 맞는 그림(오른쪽)이 있는지. 없으면 맞아도 밀리고 번쩍이기만 한다. */
    private readonly hasHurtArt = false,
  ) {
    super(sprite, body, space, controller, start, facing);
  }

  protected clipFor(pose: Stance, facing: Readonly<Facing>): CardinalClip {
    // 공격은 대각선 쪽을 보고 있으면 그 대각선의 키 포즈 그림을 쓴다(아이소메트릭 전투). 다른 자세는 아직 네 방향 그림뿐이다.
    if (pose === 'attack' && facing.diagonal)
      return DIAGONAL_ATTACKS[facing.diagonal.back ? 1 : 0][facing.diagonal.left ? 1 : 0];
    const views = CLIPS[pose];
    if (facing.side) return facing.left ? views.left : views.right;
    return facing.back ? views.back : views.front;
  }

  protected override winces(facing: Readonly<Facing>): boolean {
    return this.hasHurtArt && facing.side === true && !facing.left;
  }
}
