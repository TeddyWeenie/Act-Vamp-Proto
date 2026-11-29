import type { TimeFreeze, Updatable } from '../capabilities';

/**
 * 맞는 순간 세상을 아주 잠깐 멈추는 것(히트 스톱).
 * 감싼 것(월드)에 흐르는 시간만 멈추고, 이야기와 카메라는 그대로 흐르게 한다.
 * 여러 번 멈추라고 하면 더하지 않고 가장 긴 것 하나만 지킨다(연타가 굼뜨게 느껴지지 않게).
 */
export class HitStop implements Updatable, TimeFreeze {
  private left = 0;

  constructor(private readonly inner: Updatable) {}

  /** 지금 멈춰 있는지. */
  get frozen(): boolean {
    return this.left > 0;
  }

  freeze(seconds: number): void {
    this.left = Math.max(this.left, seconds);
  }

  update(dt: number): void {
    if (this.left > 0) {
      this.left = Math.max(0, this.left - dt);
      this.inner.update(0);
      return;
    }
    this.inner.update(dt);
  }
}
