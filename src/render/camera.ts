import { OrthographicCamera, Plane, Raycaster, Vector2, Vector3, type Camera } from 'three';
import type {
  CameraCut,
  GroundPicker,
  ScreenPoint,
  ScreenProjector,
  ScreenShaker,
} from '../game/capabilities';
import { VIEW, towardCamera, type Vec2, type Vec3, type ViewAngle } from '../game/logic/view';

const DISTANCE = 60;
const FOLLOW_RATE = 6;
/** 처음 거리에 견주어 얼마나 당기고 밀 수 있는지. */
const MIN_ZOOM = 0.6;
const MAX_ZOOM = 1.5;
/** 가장 세게 흔들 때 화면이 밀리는 거리(월드 단위)와, 흔들림이 1초에 잦아드는 양. */
const SHAKE_REACH = 0.22;
const SHAKE_DECAY = 2.4;

/** 정해진 각도로 내려다보는 고정 시점 카메라. 각도는 처음에 받은 그대로이고 대상만 따라간다. */
export class QuarterCamera implements GroundPicker, ScreenProjector, ScreenShaker, CameraCut {
  private readonly lens = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  private readonly target = new Vector3();
  private readonly offset: Vector3;
  private readonly raycaster = new Raycaster();
  private readonly ground = new Plane(new Vector3(0, 1, 0), 0);
  // 매번 새로 만들지 않고 다시 쓰는 계산용 벡터.
  private readonly pointer = new Vector2();
  private readonly hit = new Vector3();
  private readonly projected = new Vector3();
  /** 장면에 따라 잠시 당겨 보는 배율. 1이면 보통이고, 작을수록 가까이 본다. */
  private closeness = 1;
  private closenessTarget = 1;
  private readonly minViewHeight: number;
  private readonly maxViewHeight: number;
  private aspect = 16 / 9;
  /** 흔들림의 남은 세기(0~1)와 흔들린 시간. 세기의 제곱만큼 밀어서 끝으로 갈수록 빨리 잦아든다. */
  private trauma = 0;
  private shakeTime = 0;

  /** viewHeight: 화면 세로에 들어오는 월드 길이. 작을수록 확대된다. */
  constructor(
    angle: ViewAngle = VIEW,
    private viewHeight = 8.6,
  ) {
    this.minViewHeight = viewHeight * MIN_ZOOM;
    this.maxViewHeight = viewHeight * MAX_ZOOM;
    const dir = towardCamera(angle.elevation, angle.azimuth);
    this.offset = new Vector3(dir.x, dir.y, dir.z).multiplyScalar(DISTANCE);
    this.apply();
  }

  /** 렌더러에 넘길 카메라. */
  get camera(): Camera {
    return this.lens;
  }

  /** 카메라가 바라보는 지점. */
  get focus(): Vector3 {
    return this.target;
  }

  resize(width: number, height: number): void {
    this.aspect = width / Math.max(1, height);
    this.apply();
  }

  zoom(delta: number): void {
    this.viewHeight = Math.max(this.minViewHeight, Math.min(this.maxViewHeight, this.viewHeight + delta));
    this.apply();
  }

  /** 화면을 잠시 당기거나 되돌린다. ratio가 1보다 작으면 가까이 본다. 휠로 정한 거리는 그대로 남는다. */
  closeUp(ratio: number): void {
    this.closenessTarget = ratio;
  }

  shake(strength: number): void {
    this.trauma = Math.min(1, this.trauma + strength);
  }

  /** 그 자리로 바로 옮긴다(장면 전환). */
  cutTo(point: Readonly<Vec2>): void {
    this.follow(point, 0, true);
  }

  /** 대상 위치로 부드럽게 따라간다. snap이면 바로 옮긴다. */
  follow(point: Readonly<Vec2>, dt: number, snap = false): void {
    const k = snap ? 1 : 1 - Math.exp(-FOLLOW_RATE * dt);
    if (this.closeness !== this.closenessTarget) {
      const gap = this.closenessTarget - this.closeness;
      this.closeness = Math.abs(gap) < 0.002 ? this.closenessTarget : this.closeness + gap * k;
      this.apply();
    }
    this.target.x += (point.x - this.target.x) * k;
    this.target.z += (point.z - this.target.z) * k;
    this.target.y = 1;
    this.lens.position.copy(this.target).add(this.offset);
    this.lens.lookAt(this.target);
    this.tremble(dt);
    this.lens.updateMatrixWorld();
  }

  /** 흔들림이 남아 있으면 카메라를 화면 안에서 좌우위아래로 조금 민다. 서로 다른 빠르기의 물결을 섞어 규칙적이지 않게 한다. */
  private tremble(dt: number): void {
    if (this.trauma <= 0) return;
    this.shakeTime += dt;
    this.trauma = Math.max(0, this.trauma - SHAKE_DECAY * dt);
    const t = this.shakeTime;
    const amount = this.trauma * this.trauma * SHAKE_REACH;
    this.lens.translateX(amount * (Math.sin(t * 53) + 0.5 * Math.sin(t * 91 + 1.3)) * 0.67);
    this.lens.translateY(amount * (Math.sin(t * 61 + 0.7) + 0.5 * Math.sin(t * 107)) * 0.67);
  }

  pickGround(ndcX: number, ndcY: number): Vec2 | null {
    this.raycaster.setFromCamera(this.pointer.set(ndcX, ndcY), this.lens);
    const hit = this.raycaster.ray.intersectPlane(this.ground, this.hit);
    return hit ? { x: hit.x, z: hit.z } : null;
  }

  toScreen(point: Readonly<Vec3>): ScreenPoint {
    const p = this.projected.set(point.x, point.y, point.z).project(this.lens);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }

  private apply(): void {
    const halfH = (this.viewHeight * this.closeness) / 2;
    const halfW = halfH * this.aspect;
    this.lens.left = -halfW;
    this.lens.right = halfW;
    this.lens.top = halfH;
    this.lens.bottom = -halfH;
    this.lens.updateProjectionMatrix();
  }
}
