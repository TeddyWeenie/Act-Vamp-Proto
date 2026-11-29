import type { CurtainScreen } from '../game/story/screens';
import { el } from './dom';

/** 화면 전체를 덮는 검은 막. 다 걷히면 감춰서 클릭을 막지 않는다. */
export class CurtainView implements CurtainScreen {
  private readonly layer = el('div', 'curtain');

  constructor(parent: HTMLElement) {
    this.layer.hidden = true;
    parent.append(this.layer);
  }

  cover(amount: number): void {
    this.layer.hidden = amount <= 0;
    this.layer.style.opacity = String(Math.min(1, Math.max(0, amount)));
  }
}
