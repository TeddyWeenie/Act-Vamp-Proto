import { el } from './dom';

/** 일시 정지 메뉴가 바깥에 알리는 일. */
export interface PauseHooks {
  /** 멈췄다(true) 또는 다시 흐른다(false). */
  paused(paused: boolean): void;
  /** 설정 창을 연다. 닫히면 done을 부른다. */
  settings(done: () => void): void;
}

/**
 * 일시 정지. 구석의 단추나 P를 누르면, 또는 아무 창도 열려 있지 않을 때 Esc를 누르면 멈춘다.
 * 멈춘 동안 키는 이 메뉴만 받고, 화면은 그대로 보이되 시간은 흐르지 않는다.
 */
export class PauseView {
  private readonly button = el('button', 'pause-button');
  private readonly layer = el('div', 'pause-screen layer');
  private enabled = false;

  constructor(
    private readonly parent: HTMLElement,
    private readonly hooks: PauseHooks,
  ) {
    this.button.type = 'button';
    this.button.setAttribute('aria-label', '일시 정지');
    this.button.replaceChildren(el('span', 'pause-glyph'), el('kbd', '', 'P'));
    this.button.hidden = true;
    this.button.addEventListener('click', () => this.pause());

    const card = el('div', 'pause-card panel');
    const resume = el('button', 'front-button primary');
    resume.type = 'button';
    resume.replaceChildren(el('kbd', '', 'Esc'), '계속하기');
    resume.addEventListener('click', () => this.resume());
    const settings = el('button', 'front-button');
    settings.type = 'button';
    settings.textContent = '설정';
    settings.addEventListener('click', () => {
      this.layer.classList.add('dim');
      this.hooks.settings(() => this.layer.classList.remove('dim'));
    });
    card.append(
      el('small', 'front-kicker', 'PAUSE'),
      el('h2', 'pause-heading', '잠시 멈춤'),
      resume,
      settings,
    );
    this.layer.append(card);
    this.layer.hidden = true;
    parent.append(this.button, this.layer);
    window.addEventListener('keydown', this.onKey, { capture: true });
  }

  /** 첫 화면이 걷힌 뒤부터 멈출 수 있다. */
  enable(): void {
    this.enabled = true;
    this.button.hidden = false;
  }

  get isPaused(): boolean {
    return !this.layer.hidden;
  }

  pause(): void {
    if (!this.enabled || this.isPaused) return;
    this.layer.hidden = false;
    this.hooks.paused(true);
  }

  resume(): void {
    if (!this.isPaused) return;
    this.layer.hidden = true;
    this.hooks.paused(false);
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (!this.enabled || event.repeat) {
      if (this.isPaused) event.stopImmediatePropagation();
      return;
    }
    if (this.isPaused) {
      // 멈춘 동안 키는 뒤의 화면에 가지 않는다.
      event.stopImmediatePropagation();
      if (event.code === 'Escape' || event.code === 'KeyP') this.resume();
      return;
    }
    if (event.code === 'KeyP' || (event.code === 'Escape' && !this.anyLayerOpen())) {
      event.stopImmediatePropagation();
      this.pause();
    }
  };

  /** 대화, 전투 메뉴, 수첩 같은 다른 창이 떠 있는지. 떠 있으면 Esc는 그 창의 것이다. */
  private anyLayerOpen(): boolean {
    return [...this.parent.querySelectorAll<HTMLElement>('.layer')].some(
      (layer) => layer !== this.layer && !layer.hidden,
    );
  }
}
