import type { StoryScene } from './scene';
import type { CurtainScreen } from './screens';

/** 막이 내려오는 시간, 다 덮인 채 머무는 시간, 다시 걷히는 시간(초). */
const FALL = 0.35;
const HOLD = 0.15;
const RISE = 0.35;

/**
 * 문을 지나 다른 곳으로 옮겨 가는 장면. 화면을 검게 덮고, 다 덮인 순간에 옮겨 가고(cross), 다시 걷는다.
 * 어디로 옮겨 가는지는 넘겨받은 cross가 정하므로, 건물에 들어갈 때도 나올 때도 이 클래스 하나를 쓴다.
 */
export class PassageScene implements StoryScene {
  private time = 0;
  private crossed = false;

  constructor(
    private readonly curtain: CurtainScreen,
    private readonly cross: () => void,
    private readonly after: () => StoryScene | null = () => null,
  ) {}

  get finished(): boolean {
    return this.time >= FALL + HOLD + RISE;
  }

  begin(): void {
    this.time = 0;
    this.crossed = false;
    this.curtain.cover(0);
  }

  update(dt: number): void {
    this.time += dt;
    if (this.time < FALL) {
      this.curtain.cover(this.time / FALL);
      return;
    }
    if (!this.crossed) {
      this.crossed = true;
      this.cross();
    }
    const rising = this.time - FALL - HOLD;
    this.curtain.cover(rising <= 0 ? 1 : Math.max(0, 1 - rising / RISE));
  }

  next(): StoryScene | null {
    return this.after();
  }
}
