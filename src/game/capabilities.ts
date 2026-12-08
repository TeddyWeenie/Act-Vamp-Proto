import type { Object3D } from 'three';
import type { Bounds, Footprint } from './logic/movement';
import type { Vec2, Vec3 } from './logic/view';

/**
 * 객체들이 서로에게 요구하는 "할 수 있는 일"을 작은 인터페이스로 나눠 둔다.
 * 클래스는 구체적인 상대 대신 이 인터페이스에만 기대므로, 구현을 바꾸거나 새로 더해도 쓰는 쪽은 그대로다.
 */

/** 매 프레임 시간이 흐르는 것. */
export interface Updatable {
  update(dt: number): void;
}

/** 지면을 차지해서 캐릭터가 지나갈 수 없는 것. */
export interface Obstacle {
  readonly footprint: Footprint;
}

/** 건물 뒤에 숨었는지 살펴볼 대상. */
export interface OcclusionTarget {
  readonly position: Readonly<Vec2>;
  /** 가림 검사에 쓰는 높이들(발목, 허리, 머리). 발밑에서 잰 값이다. */
  readonly occlusionHeights: readonly number[];
  /** 발이 놓인 높이. 계단 위에 서 있으면 0보다 크다. */
  readonly elevation: number;
  /** 화면에서 보이는 몸의 절반 폭. 몸 한쪽만 가려져도 알아채는 데 쓴다. */
  readonly halfWidth: number;
  /** 장면에서 감춰져 있는지. 감춰진 대상은 가려져도 상관없으므로 살피지 않는다. */
  readonly hidden?: boolean;
}

/** 가려지지 않게 지켜볼 대상을 받아 주는 것. */
export interface OcclusionWatch {
  include(target: OcclusionTarget): void;
}

/** 어느 자리에 선 사람이 건물이나 소품에 가리지 않고 화면에 다 보이는지 알려 주는 것. */
export interface SightMap {
  /** point에 키가 height 이하인 누가 서도 몸통과 머리가 아무것에도 가리지 않는지. */
  isInSight(point: Readonly<Vec2>, height: number): boolean;
}

/** 캐릭터를 가릴 수 있고, 가리면 스스로 옅어지는 것. */
export interface Occluder {
  occludes(target: OcclusionTarget, towardCamera: Vec3): boolean;
  setOccluding(occluding: boolean): void;
  /**
   * 자리를 고를 때 쓰는 더 엄격한 검사: 스스로 옅어지지 않는 부분(통, 울타리, 나무 밑동)까지 몸을 가리는지.
   * 없으면 occludes와 같다.
   */
  hides?(target: OcclusionTarget, towardCamera: Vec3): boolean;
}

/** 걸어 다닐 수 있는 공간. 장애물과 맵 경계를 안다. */
export interface CollisionSpace {
  /** from에서 dir로 distance만큼 걸었을 때 실제로 도착하는 위치. */
  move(from: Readonly<Vec2>, dir: Readonly<Vec2>, distance: number, radius: number): Vec2;
  /** 맵 안쪽으로 당긴 위치. */
  clamp(point: Readonly<Vec2>): Vec2;
}

/** 딛고 올라설 수 있는 것(계단, 단). 캐릭터가 그 안에 파묻히지 않고 위에 서게 한다. */
export interface Raised {
  /** 그 자리에서 발이 닿는 윗면의 높이. 디딜 것이 없으면 0. */
  floorAt(point: Readonly<Vec2>): number;
}

/** 발 디딜 바닥의 높이를 아는 것. */
export interface Terrain {
  /** 반지름 radius인 발밑 원이 그 자리에 섰을 때 디디는 바닥의 높이. */
  heightAt(point: Readonly<Vec2>, radius: number): number;
}

/** 캐릭터가 걷는 공간: 어디서 막히는지와 바닥이 얼마나 높은지를 함께 안다. */
export interface WalkableSpace extends CollisionSpace, Terrain {}

/** 화면 좌표(-1~1)가 가리키는 지면 위치를 알려 주는 것. */
export interface GroundPicker {
  pickGround(ndcX: number, ndcY: number): Vec2 | null;
}

/** 화면 안의 한 점. 왼쪽 위가 (0, 0), 오른쪽 아래가 (1, 1)이다. */
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

/** 장면 속 위치가 화면의 어디에 보이는지 알려 주는 것. 머리 위 숫자나 표시를 띄울 때 쓴다. */
export interface ScreenProjector {
  toScreen(point: Readonly<Vec3>): ScreenPoint;
}

/** 빈자리인지 알려 주는 것. */
export interface ClearanceMap {
  isClear(point: Readonly<Vec2>, radius: number): boolean;
}

/** 서 있을 수는 없어도(계단 위) 걸어 들어갈 수는 있는 자리인지 아는 것. 클릭 이동의 마지막 걸음에 쓴다. */
export interface WalkwayMap extends ClearanceMap {
  isWalkable(point: Readonly<Vec2>, radius: number): boolean;
}

/** 클릭 이동의 목적지를 알려 주는 것. */
export interface DestinationProvider {
  readonly destination: Readonly<Vec2> | null;
}

/** 장면에 세울 수 있는 동작 그림. 캐릭터는 이것이 스프라이트인지 다른 무엇인지 알 필요가 없다. */
export interface SpriteAnimator<Clip extends string> extends Updatable {
  readonly root: Object3D;
  readonly clip: Clip;
  /** 반복하지 않는 동작이 끝났는지. */
  readonly finished: boolean;
  play(clip: Clip, restart?: boolean): void;
  /** 화면 왼쪽을 보게 할지 오른쪽을 보게 할지. 그림을 뒤집을지는 구현이 그림의 원래 방향을 보고 정한다. */
  faceLeft(left: boolean): void;
  /** height는 발이 놓이는 높이다. 계단 위에 서면 0보다 크다. */
  setPosition(x: number, z: number, height: number): void;
  /** 맞았을 때 seconds 동안 하얗게 번쩍였다가 돌아온다. */
  flash(seconds: number): void;
  /** 그림과 발밑 그림자를 함께 옅게 한다(1이면 그대로, 0이면 보이지 않음). 쓰러져 사라질 때 쓴다. */
  setOpacity(opacity: number): void;
  /** 지금 모습 그대로 그 자리에 잔상을 하나 남긴다. 잔상은 몸이 떠나도 그 자리에서 잠깐 옅어지다 사라진다. */
  leaveAfterimage(): void;
}

/** 장면에 세운 움직이지 않는 그림. 소품은 이것이 어떻게 그려지는지 알 필요가 없다. */
export interface StillImage {
  readonly root: Object3D;
  /** 세운 그림의 월드 너비와 높이. */
  readonly width: number;
  readonly height: number;
  setOpacity(opacity: number): void;
}

/** 3D 물체를 올려놓을 수 있는 무대. three의 Scene이 여기에 맞는다. */
export interface Stage {
  add(object: Object3D): unknown;
}

/** 마을과 떨어져 있는 걸을 수 있는 구역을 가진 것(건물 안). */
export interface WalkArea {
  readonly walkArea: Bounds;
}

export function isWalkArea(value: object): value is WalkArea {
  return 'walkArea' in value;
}

/** 카메라를 한 자리로 바로 옮기는 것. 문을 지나 다른 구역으로 갈 때 화면이 미끄러지지 않게 한다. */
export interface CameraCut {
  cutTo(point: Readonly<Vec2>): void;
}

export function isObstacle(value: object): value is Obstacle {
  return 'footprint' in value;
}

export function isRaised(value: object): value is Raised {
  return 'floorAt' in value;
}

export function isOccluder(value: object): value is Occluder {
  return 'occludes' in value && 'setOccluding' in value;
}

/** 세상의 시간을 아주 잠깐 멈추는 것(히트 스톱). 맞는 순간을 또렷하게 보여 준다. */
export interface TimeFreeze {
  freeze(seconds: number): void;
}

/** 화면을 흔드는 것. strength는 0~1이고, 여러 번 흔들면 쌓였다가 잦아든다. */
export interface ScreenShaker {
  shake(strength: number): void;
}

/** 맞은 자리에서 튀는 것의 종류: 몸에 맞음, 배리어에 맞음, 배리어가 깨짐, 막아 냄, 룬 탄이 터짐. */
export type BurstKind = 'flesh' | 'barrier' | 'shatter' | 'guard' | 'rune';

/** 회복 효과의 모양. 흡혈은 drain이 따로 보여 준다. */
export type MendEffect = 'hp' | 'barrier' | 'guard';

/** 날아가는 탄 하나. 닿으면 landed가 참이 된다. */
export interface Flight {
  readonly landed: boolean;
}

/** 전투의 시각 효과를 만드는 것. 전투 연출은 효과가 어떻게 그려지는지 모른다. */
export interface BattleEffects {
  /** at에서 종이 조각과 타격 표시가 튄다. away는 조각이 주로 날아갈 쪽(맞은 방향)이다. */
  burst(at: Readonly<Vec3>, kind: BurstKind, away: Readonly<Vec2>): void;
  /** from에서 to로 탄을 날린다. 닿으면 그 자리에서 룬이 터진다. */
  launch(from: Readonly<Vec3>, to: Readonly<Vec3>): Flight;
  /** 리시엔의 혈월 찌르기: at 뒤에 붉은 초승달이 떠오르고 붉은 베기 자국이 남는다. */
  bloodMoon(at: Readonly<Vec3>): void;
  /** from(맞은 자리)에서 to(리시엔)로 붉은 기운이 빨려 들어간다. 모두 닿으면 landed가 참이 된다. */
  drain(from: Readonly<Vec3>, to: Readonly<Vec3>): Flight;
  /** 종지기의 철퇴가 땅을 내리친 자리(at, 발밑 높이)에서 잿빛 충격 고리가 퍼지고 불티가 튄다. */
  toll(at: Readonly<Vec3>): void;
  /** 대쉬로 박차고 나가는 자리(at, 발밑 높이)에서 흙먼지가 일고 바람이 toward 쪽으로 휘감기며 흩날린다. */
  gust(at: Readonly<Vec3>, toward: Readonly<Vec2>): void;
  /** 근접 공격이 맞는 순간의 베기 자국. away는 휘두른 쪽(맞은 쪽 - 때린 쪽)이다. */
  slash(at: Readonly<Vec3>, away: Readonly<Vec2>): void;
  /** at(가슴 높이)에서 회복·배리어·방어 효과가 피어난다. */
  mend(at: Readonly<Vec3>, kind: MendEffect): void;
  /** 쓰러진 적이 at(가슴 높이)에서 찢어진 종이와 종이 구름으로 흩어진다. size는 그 적의 키다. */
  vanish(at: Readonly<Vec3>, size: number): void;
}
