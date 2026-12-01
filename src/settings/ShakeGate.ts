import type { ScreenShaker } from '../game/capabilities';

/** 설정에서 화면 흔들림을 껐으면 흔들지 않는다(장식자). 맞는 순간의 다른 손맛은 그대로다. */
export class ShakeGate implements ScreenShaker {
  constructor(
    private readonly inner: ScreenShaker,
    private readonly allowed: () => boolean,
  ) {}

  shake(strength: number): void {
    if (this.allowed()) this.inner.shake(strength);
  }
}
