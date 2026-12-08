import type { OcclusionTarget, SpriteAnimator, WalkableSpace } from '../capabilities';
import type { CharacterController, MoveIntent } from '../control/controller';
import type { FacingRule } from '../logic/facing';
import type { Facing } from '../logic/movement';
import type { Vec2 } from '../logic/view';
import {
  CHARACTER_STATES,
  LUNGE_PACE,
  RUN_PACE,
  type CharacterActions,
  type CharacterState,
  type Stance,
} from '../states/characterStates';
import { Recoil } from '../logic/recoil';
import { Entity } from './Entity';

/** 캐릭터의 몸 크기와 빠르기. */
export interface CharacterBody {
  /** 걷는 속도(월드 단위/초). */
  readonly speed: number;
  /** 충돌에 쓰는 발밑 원의 반지름. */
  readonly radius: number;
  /** 키. 가림 검사 높이를 정한다. */
  readonly height: number;
}

/** 이동 거리의 이 비율도 나아가지 못하면 막힌 것으로 본다. */
const BLOCKED_RATIO = 0.2;
/** 쓰러져 사라질 때 몸이 주저앉는 정도(키에 대한 비율)와 옆으로 퍼지는 정도. 종이가 구겨지며 내려앉는 모습이다. */
const VANISH_SQUASH = 0.45;
const VANISH_SPREAD = 0.12;
/** 돌진할 때 이만큼(월드 단위) 지나갈 때마다 잔상을 하나 남긴다. */
const AFTERIMAGE_STEP = 1.1;

/**
 * 걸어 다니는 2D 캐릭터의 공통 뼈대.
 * 위치, 방향, 행동 상태를 스스로 관리하고, 무엇에 조종되는지, 어떤 공간을 걷는지, 방향을 어떻게 정하는지는 주입받는다.
 * 하위 클래스는 자세를 자기 그림 이름으로 바꾸는 방법만 정한다.
 */
export abstract class Character<Clip extends string>
  extends Entity
  implements OcclusionTarget, CharacterActions
{
  readonly occlusionHeights: readonly number[];

  private state: CharacterState = CHARACTER_STATES.idle;
  private pose: Stance = 'idle';
  private current: Vec2;
  private direction: Facing;
  private fallen = false;
  /** 달려들기를 막 시작해 제자리에서 힘을 모으는 남은 시간(초)과, 지금 달리는 중인지. */
  private launchLeft = 0;
  private dashing = false;
  /** 마지막 잔상을 남긴 뒤 지나온 거리. */
  private sinceAfterimage = 0;
  /** 다음 돌진이 박차고 나가는 순간 한 번 부를 것(바람 이펙트). */
  private launchListener: ((from: Vec2, dir: Vec2) => void) | null = null;
  /** 달려들기 전에 제자리에서 힘을 모으는 시간(초). 대쉬 그림의 웅크림·박차기 칸 길이다. 0이면 바로 달린다. */
  protected launchWindUp = 0;
  /** 대쉬 그림(웅크림·박차기)이 있어 적에게 한 번에 날아드는 돌진을 하는지. */
  get lunges(): boolean {
    return this.launchWindUp > 0;
  }

  /** 다음 돌진이 힘 모으기를 끝내고 박차고 나가는 순간, 그 자리와 가는 쪽을 한 번 알려 준다. */
  onNextLaunch(listener: (from: Vec2, dir: Vec2) => void): void {
    this.launchListener = listener;
  }

  /** 전투 중이라 무기를 들고 있는지. 전투 대기 그림을 가진 인물은 서 있을 때 그 그림을 쓴다. */
  private armedNow = false;
  private readonly recoilMotion = new Recoil();
  /** 사라지는 중이면 남은 시간과 전체 시간(초). */
  private vanishLeft = 0;
  private vanishSpan = 0;

  protected constructor(
    private readonly sprite: SpriteAnimator<Clip>,
    private readonly body: CharacterBody,
    private readonly space: WalkableSpace,
    readonly controller: CharacterController,
    start: Readonly<Vec2>,
    private readonly facingRule: FacingRule,
  ) {
    super(sprite.root);
    this.current = { x: start.x, z: start.z };
    this.direction = facingRule.initial;
    this.occlusionHeights = [0.25, body.height * 0.55, body.height * 0.95];
    this.sprite.setPosition(start.x, start.z, this.elevation);
  }

  get position(): Readonly<Vec2> {
    return this.current;
  }

  /** 발이 놓인 높이. 평지에서는 0이고 계단 위에서는 그 단의 높이다. */
  get elevation(): number {
    return this.space.heightAt(this.current, this.body.radius);
  }

  /** 키. 머리 위에 숫자나 표시를 띄울 높이를 정할 때 쓴다. */
  get height(): number {
    return this.body.height;
  }

  get hidden(): boolean {
    return !this.root.visible;
  }

  get halfWidth(): number {
    return this.body.radius;
  }

  get facing(): Readonly<Facing> {
    return this.direction;
  }

  /** 지금 보여 주는 그림 이름. */
  get clip(): Clip {
    return this.sprite.clip;
  }

  get poseFinished(): boolean {
    return this.sprite.finished;
  }

  /** 걷지 않고 바로 옮긴다. 장면 전환이나 검증에 쓴다. */
  placeAt(point: Readonly<Vec2>): void {
    this.current = { x: point.x, z: point.z };
    this.controller.stop();
  }

  show(pose: Stance, restart = false): void {
    if (pose !== 'run') this.dashing = false;
    this.pose = pose;
    this.sprite.play(this.clipFor(pose, this.direction), restart);
  }

  /** 전투에 들어가면 무기를 들고, 끝나면 거둔다. 그림만 바뀌고 움직임은 그대로다. */
  setArmed(armed: boolean): void {
    if (this.armedNow === armed) return;
    this.armedNow = armed;
    this.sprite.play(this.clipFor(this.pose, this.direction));
  }

  /** 무기를 들고 있는지(전투 중). */
  protected get armed(): boolean {
    return this.armedNow;
  }

  /** 걷지 않고 그 방향을 바라본다. 대화 상대나 전투의 맞은편을 볼 때 쓴다. */
  turnTo(dir: Readonly<Vec2>): void {
    const rule = this.facingRule;
    this.direction = rule.face ? rule.face(dir, this.direction) : rule.next(dir, this.direction);
    this.sprite.play(this.clipFor(this.pose, this.direction));
  }

  /**
   * 쓰러졌는지 나타낸다. 쓰러진 그림이 아직 없어서 지금은 서 있는 그림을 옆으로 눕힌다.
   * 쓰러진 동작 그림이 생기면 이 안만 바꾸면 되고, 부르는 쪽은 그대로다.
   */
  setFallen(fallen: boolean): void {
    this.fallen = fallen;
    this.lean();
  }

  /**
   * 쓰러져 seconds 동안 구겨지듯 주저앉으며 옅어지고, 다 사라지면 장면에서 감춘다.
   * 찢어져 흩어지는 종이는 이펙트가 그 위에 함께 그린다.
   */
  vanish(seconds: number): void {
    this.vanishLeft = Math.max(seconds, 0.01);
    this.vanishSpan = this.vanishLeft;
  }

  /** 사라지는 중인지. 다 사라진 뒤에는 false다. */
  get vanishing(): boolean {
    return this.vanishLeft > 0;
  }

  /** 사라졌던 몸을 원래대로 되돌려 다시 보이게 한다(진 전투를 다시 할 때). */
  restore(): void {
    this.vanishLeft = 0;
    this.vanishSpan = 0;
    this.sprite.setOpacity(1);
    this.root.scale.set(1, 1, 1);
    this.setVisible(true);
  }

  /** 맞아서 dir 쪽으로 distance만큼 밀렸다가 돌아온다. 실제 자리는 그대로이고 보이는 자리만 움직인다. */
  recoil(dir: Readonly<Vec2>, distance: number): void {
    this.recoilMotion.push(dir, distance);
  }

  /** 맞아서 움찔한다. 맞는 그림이 있는 캐릭터만 그 그림을 한 번 보여 주고, 끝나면 다시 선다. */
  wince(): void {
    if (this.fallen || !this.winces(this.direction)) return;
    this.state = CHARACTER_STATES.hurt;
    this.state.enter(this);
  }

  /** 맞은 순간 몸이 하얗게 번쩍인다. */
  flash(seconds: number): void {
    this.sprite.flash(seconds);
  }

  walk(intent: MoveIntent, dt: number): boolean {
    // 달려들기는 제자리에서 웅크렸다 박차는 칸이 끝난 뒤에 몸이 나간다(그동안 미끄러지지 않게).
    const dashing = (intent.pace ?? 1) >= RUN_PACE;
    if (dashing && !this.dashing) {
      this.launchLeft = this.launchWindUp;
      this.sinceAfterimage = AFTERIMAGE_STEP; // 박차는 자리에 첫 잔상을 남긴다.
    }
    this.dashing = dashing;
    if (dashing && this.launchLeft > 0) {
      this.launchLeft -= dt;
      this.direction = this.facingRule.next(intent.dir, this.direction);
      return true;
    }
    const distance = Math.min(this.body.speed * (intent.pace ?? 1) * dt, intent.maxDistance);
    if (distance <= 0) return true;
    const next = this.space.move(this.current, intent.dir, distance, this.body.radius);
    const moved = Math.hypot(next.x - this.current.x, next.z - this.current.z);
    this.direction = this.facingRule.next(intent.dir, this.direction);
    if ((intent.pace ?? 1) >= LUNGE_PACE) {
      const listener = this.launchListener;
      this.launchListener = null;
      listener?.({ ...this.current }, { ...intent.dir });
      this.trail(this.current, next);
    }
    this.current = next;
    return moved > distance * BLOCKED_RATIO;
  }

  override update(dt: number): void {
    const next = this.state.update(this, dt);
    if (next !== this.state) {
      this.state = next;
      next.enter(this);
    }
    this.recoilMotion.update(dt);
    const shove = this.recoilMotion.offset;
    this.sprite.faceLeft(this.direction.left);
    this.sprite.setPosition(this.current.x + shove.x, this.current.z + shove.z, this.elevation);
    this.lean();
    this.fade(dt);
    this.sprite.update(dt);
  }

  /**
   * 돌진하며 지나온 길(from→to)에 일정한 간격으로 잔상을 남긴다. 한 프레임에 여러 칸을 건너도 간격은 같다.
   * 잔상은 그 자리의 모습이므로 그림을 잠깐 그 자리에 옮겨 남기고, 몸 자리는 update가 다시 맞춘다.
   */
  private trail(from: Readonly<Vec2>, to: Readonly<Vec2>): void {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    if (length === 0) return;
    let along = AFTERIMAGE_STEP - this.sinceAfterimage;
    for (; along <= length; along += AFTERIMAGE_STEP) {
      const k = along / length;
      const x = from.x + (to.x - from.x) * k;
      const z = from.z + (to.z - from.z) * k;
      this.sprite.setPosition(x, z, this.space.heightAt({ x, z }, this.body.radius));
      this.sprite.leaveAfterimage();
    }
    this.sinceAfterimage = length - (along - AFTERIMAGE_STEP);
  }

  /** 사라지는 중이면 주저앉히고 옅게 하고, 다 사라지면 감춘다. */
  private fade(dt: number): void {
    if (this.vanishLeft <= 0) return;
    this.vanishLeft = Math.max(0, this.vanishLeft - dt);
    // 처음에는 천천히, 끝으로 갈수록 빨리 무너진다.
    const t = 1 - this.vanishLeft / this.vanishSpan;
    const k = t * t;
    this.root.scale.set(1 + VANISH_SPREAD * k, 1 - VANISH_SQUASH * k, 1);
    this.sprite.setOpacity(1 - k);
    if (this.vanishLeft === 0) {
      this.setVisible(false);
      this.root.scale.set(1, 1, 1);
      this.sprite.setOpacity(1);
    }
  }

  /** 쓰러졌으면 옆으로 눕히고, 맞아서 흔들리는 중이면 그만큼 기울인다. */
  private lean(): void {
    this.root.rotation.z = (this.fallen ? Math.PI / 2 : 0) + this.recoilMotion.tilt;
  }

  /** 자세와 방향에 맞는 그림 이름. 가진 그림이 캐릭터마다 달라서 하위 클래스가 정한다. */
  protected abstract clipFor(pose: Stance, facing: Readonly<Facing>): Clip;

  /** 지금 방향에 맞는 그림이 있는지. 없으면 맞아도 움찔하는 그림 없이 밀리고 번쩍이기만 한다. */
  protected winces(_facing: Readonly<Facing>): boolean {
    return false;
  }
}
