import type { Vec2 } from './view';

/** 밀려나는 데 걸리는 시간과, 제자리로 돌아오는 데 걸리는 시간(초). 빨리 밀리고 천천히 돌아와야 세게 맞은 느낌이 난다. */
const OUT_SECONDS = 0.07;
const BACK_SECONDS = 0.32;
/** 종이 인형이 흔들리는 세기(라디안), 빠르기, 잦아드는 빠르기, 흔들림이 끝나는 시간. */
const WOBBLE = 0.16;
const WOBBLE_SPEED = 28;
const WOBBLE_DAMPING = 7;
const WOBBLE_SECONDS = 0.8;

/**
 * 맞은 몸이 뒤로 밀렸다가 돌아오며 종이처럼 흔들리는 움직임(넉백).
 * 몸의 실제 자리는 그대로 두고 보이는 자리만 잠깐 옮기므로, 벽이나 대형 자리 계산과 다투지 않는다.
 */
export class Recoil {
  private dir: Vec2 = { x: 0, z: 0 };
  private distance = 0;
  private time = Number.POSITIVE_INFINITY;

  /** dir 쪽으로 distance만큼 밀려나기 시작한다. */
  push(dir: Readonly<Vec2>, distance: number): void {
    const length = Math.hypot(dir.x, dir.z);
    this.dir = length > 0 ? { x: dir.x / length, z: dir.z / length } : { x: 0, z: 0 };
    this.distance = distance;
    this.time = 0;
  }

  update(dt: number): void {
    this.time += dt;
  }

  /** 밀려 있는 정도(0~1). 처음에 빠르게 1까지 갔다가 부드럽게 0으로 돌아온다. */
  get reach(): number {
    const t = this.time;
    if (t < OUT_SECONDS) return 1 - (1 - t / OUT_SECONDS) ** 2;
    const back = (t - OUT_SECONDS) / BACK_SECONDS;
    if (back >= 1) return 0;
    return 1 - back * back * (3 - 2 * back);
  }

  /** 지금 보이는 자리가 실제 자리에서 벗어난 만큼. */
  get offset(): Vec2 {
    const k = this.reach * this.distance;
    return { x: this.dir.x * k, z: this.dir.z * k };
  }

  /**
   * 몸이 기우는 각도(화면 안에서 도는 쪽, 양수면 머리가 왼쪽으로). 밀려나는 쪽으로 머리가 젖혀졌다가 흔들리며 잦아든다.
   * 흔들림이 끝나면 정확히 0이다.
   */
  get tilt(): number {
    const t = this.time;
    if (t >= WOBBLE_SECONDS || this.distance === 0) return 0;
    const side = this.dir.x >= 0 ? -1 : 1;
    return side * WOBBLE * Math.exp(-t * WOBBLE_DAMPING) * Math.cos(t * WOBBLE_SPEED);
  }
}
