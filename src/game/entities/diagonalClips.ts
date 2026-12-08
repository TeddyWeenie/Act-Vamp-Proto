import type { BasicMotion, Diagonal } from '../../data/keyPoses';
import {
  DIAGONAL_ATTACK,
  diagonalMotionClip,
  type DiagonalAttackClip,
  type DiagonalMotionClip,
} from '../../data/sprites';
import type { Facing } from '../logic/movement';
import type { Stance } from '../states/characterStates';

/**
 * 대각선 네 방향 그림(3D 렌더 기본 동작·공격)을 쓰는 인물이 자세와 보는 쪽으로 그림을 고르는 규칙.
 * 동료(CardinalHero)와 적(StandIn)이 같은 규칙을 써서, 같은 자세면 같은 동작 띠가 나온다.
 */
export function diagonalClipFor(
  pose: Stance,
  facing: Readonly<Facing>,
  armed: boolean,
): DiagonalAttackClip | DiagonalMotionClip {
  const dir = diagonalName(diagonalOf(facing));
  if (pose === 'attack') return DIAGONAL_ATTACK[dir];
  return diagonalMotionClip(dir, motionFor(pose, armed));
}

/** 자세마다 고르는 기본 동작. 무기를 들고 서 있거나 맞을 때는 전투 대기다. */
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
