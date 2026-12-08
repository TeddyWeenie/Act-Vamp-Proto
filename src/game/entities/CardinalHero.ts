import { diagonalMotionClip, type CardinalClip, type DiagonalAttackClip } from '../../data/sprites';
import type { BasicMotion, Diagonal } from '../../data/keyPoses';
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
  lunge: { front: 'frontWalk', back: 'backWalk', left: 'leftRun', right: 'rightRun' },
};

/** [앞|뒤][오른쪽|왼쪽] 대각선의 공격 그림. */
const DIAGONAL_ATTACKS: readonly (readonly DiagonalAttackClip[])[] = [
  ['frAttack', 'flAttack'],
  ['brAttack', 'blAttack'],
];

/** 대각선 그림을 쓸 때 자세마다 고르는 기본 동작. 무기를 들고 서 있거나 맞을 때는 전투 대기다. */
function motionFor(pose: Exclude<Stance, 'attack'>, armed: boolean): BasicMotion {
  switch (pose) {
    case 'walk':
      return 'walk';
    case 'run':
      return 'run';
    case 'lunge':
      return 'dash';
    case 'hurt':
      return 'ready';
    case 'idle':
      return armed ? 'ready' : 'idle';
  }
}

export interface CardinalHeroOptions {
  /** 맞는 그림(오른쪽)이 있는지. 없으면 맞아도 밀리고 번쩍이기만 한다. */
  readonly hasHurtArt?: boolean;
  /**
   * 대각선 네 방향 그림(기본 동작·공격)을 쓰는지. 아이소메트릭 화면에서 켠다.
   * 켜면 위아래좌우 그림 대신 늘 가장 가까운 대각선 그림을 쓴다.
   */
  readonly diagonalArt?: boolean;
  /** 달려들기 전에 제자리에서 힘을 모으는 시간(초). 대쉬 그림(launchTime)에서 구한다. */
  readonly dashWindUp?: number;
}

/**
 * 앞, 뒤, 왼쪽, 오른쪽 그림을 따로 쓰는 주인공. 위아래좌우 네 방향을 본다.
 * 아이소메트릭 화면에서는 대각선 네 방향 그림을 쓴다(diagonalArt).
 * 옆모습을 뒤집어 쓰지 않으므로 무기를 든 손이 방향이나 동작에 따라 바뀌지 않는다.
 */
export class CardinalHero extends Character<CardinalClip> {
  private readonly hasHurtArt: boolean;
  private readonly diagonalArt: boolean;

  constructor(
    sprite: SpriteAnimator<CardinalClip>,
    body: CharacterBody,
    space: WalkableSpace,
    controller: CharacterController,
    start: Readonly<Vec2>,
    facing: FacingRule = new CardinalFacing(),
    options: CardinalHeroOptions = {},
  ) {
    super(sprite, body, space, controller, start, facing);
    this.hasHurtArt = options.hasHurtArt ?? false;
    this.diagonalArt = options.diagonalArt ?? false;
    this.launchWindUp = options.dashWindUp ?? 0;
  }

  protected clipFor(pose: Stance, facing: Readonly<Facing>): CardinalClip {
    if (this.diagonalArt) {
      const diagonal = diagonalOf(facing);
      if (pose === 'attack') return DIAGONAL_ATTACKS[diagonal.back ? 1 : 0][diagonal.left ? 1 : 0];
      return diagonalMotionClip(diagonalName(diagonal), motionFor(pose, this.armed));
    }
    // 공격은 대각선 쪽을 보고 있으면 그 대각선의 키 포즈 그림을 쓴다.
    if (pose === 'attack' && facing.diagonal)
      return DIAGONAL_ATTACKS[facing.diagonal.back ? 1 : 0][facing.diagonal.left ? 1 : 0];
    const views = CLIPS[pose];
    if (facing.side) return facing.left ? views.left : views.right;
    return facing.back ? views.back : views.front;
  }

  protected override winces(facing: Readonly<Facing>): boolean {
    return !this.diagonalArt && this.hasHurtArt && facing.side === true && !facing.left;
  }
}

/**
 * 지금 보는 쪽에 가장 가까운 대각선. 대각선 쪽을 보고 있으면 그대로 쓰고, 거의 가로·세로로 볼 때는
 * 앞뒤·좌우 가운데 정해진 쪽과 직전에 보던 쪽을 합친다(그래서 방향이 떨리지 않는다).
 */
function diagonalOf(facing: Readonly<Facing>): { readonly back: boolean; readonly left: boolean } {
  return facing.diagonal ?? { back: facing.back, left: facing.left };
}

function diagonalName(diagonal: { readonly back: boolean; readonly left: boolean }): Diagonal {
  return `${diagonal.back ? 'b' : 'f'}${diagonal.left ? 'l' : 'r'}`;
}
