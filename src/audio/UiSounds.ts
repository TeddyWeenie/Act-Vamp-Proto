import type { Soundtrack } from './Soundtrack';

/**
 * 화면 단추와 메뉴 키에 작은 소리를 붙인다. 화면 클래스들은 소리를 모르고, 이 클래스가 문서 전체의 누름을 듣는다.
 * 단추를 누르면 고르는 소리, Esc는 물러나는 소리, 창이 떠 있을 때 넘기거나 고르는 키는 가벼운 넘김 소리.
 */
export class UiSounds {
  constructor(
    private readonly sound: Soundtrack,
    private readonly root: HTMLElement,
  ) {
    document.addEventListener('click', this.onClick, { capture: true });
    window.addEventListener('keydown', this.onKey, { capture: true });
  }

  private readonly onClick = (event: MouseEvent): void => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (!button || button.disabled) return;
    this.sound.cue(button.classList.contains('quiet') ? 'uiCancel' : 'uiSelect');
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    if (event.repeat) return;
    if (event.code === 'Escape') {
      this.sound.cue('uiCancel');
      return;
    }
    const menuKey = /^(Digit|Numpad)[1-9]$|^Arrow|^(Enter|Space|KeyE|KeyQ)$/.test(event.code);
    if (menuKey && this.anyLayerOpen()) this.sound.cue('uiMove');
  };

  private anyLayerOpen(): boolean {
    return [...this.root.querySelectorAll<HTMLElement>('.layer')].some((layer) => !layer.hidden);
  }
}
