import type { SettingsState } from '../settings/GameSettings';
import { el } from './dom';

/** 설정 화면이 고치는 것. GameSettings가 여기에 맞는다. */
export interface SettingsSource {
  readonly current: SettingsState;
  update(change: Partial<SettingsState>): void;
}

type VolumeKey = 'master' | 'music' | 'sfx';

const VOLUMES: readonly { readonly key: VolumeKey; readonly label: string }[] = [
  { key: 'master', label: '전체 음량' },
  { key: 'music', label: '배경 음악' },
  { key: 'sfx', label: '효과음' },
];

/**
 * 설정 창: 음량 셋, 화면 흔들림, 전체 화면. 바꾸는 즉시 적용되고 저장된다.
 * 첫 화면과 일시 정지 메뉴가 함께 쓴다. 닫으면 연 쪽에 알린다.
 */
export class SettingsView {
  private readonly layer = el('div', 'settings-screen layer');
  private readonly sliders = new Map<VolumeKey, HTMLInputElement>();
  private readonly shake = el('input');
  private readonly fullscreen = el('button', 'settings-button');
  private onClose: (() => void) | null = null;

  constructor(
    parent: HTMLElement,
    private readonly settings: SettingsSource,
    /** 효과음 크기를 바꿨을 때 들려줄 소리. */
    private readonly sample: () => void,
  ) {
    const card = el('div', 'settings-card panel');
    const rows = el('div', 'settings-rows');
    for (const { key, label } of VOLUMES) {
      const slider = el('input', 'settings-slider');
      slider.type = 'range';
      slider.min = '0';
      slider.max = '100';
      slider.step = '5';
      slider.setAttribute('aria-label', label);
      const value = el('output', 'settings-value');
      slider.addEventListener('input', () => {
        value.textContent = slider.value;
        this.settings.update({ [key]: Number(slider.value) / 100 });
      });
      if (key !== 'music') slider.addEventListener('change', () => this.sample());
      this.sliders.set(key, slider);
      const row = el('label', 'settings-row');
      row.append(el('span', 'settings-label', label), slider, value);
      rows.append(row);
    }

    this.shake.type = 'checkbox';
    this.shake.className = 'settings-check';
    this.shake.addEventListener('change', () => this.settings.update({ shake: this.shake.checked }));
    const shakeRow = el('label', 'settings-row');
    const shakeBox = el('span', 'settings-toggle');
    shakeBox.append(this.shake, el('small', 'settings-note', '센 타격 때 화면이 흔들림'));
    shakeRow.append(el('span', 'settings-label', '화면 흔들림'), shakeBox);
    rows.append(shakeRow);

    this.fullscreen.type = 'button';
    this.fullscreen.addEventListener('click', () => void this.toggleFullscreen());
    const close = el('button', 'settings-button primary');
    close.type = 'button';
    close.replaceChildren(el('kbd', '', 'Esc'), '닫기');
    close.addEventListener('click', () => this.close());
    const actions = el('div', 'settings-actions');
    actions.append(this.fullscreen, close);

    card.append(el('h2', 'settings-heading', '설정'), rows, actions);
    this.layer.append(card);
    this.layer.hidden = true;
    parent.append(this.layer);

    document.addEventListener('fullscreenchange', () => this.showFullscreen());
    // 다른 화면보다 먼저 Esc를 받아 설정만 닫는다.
    window.addEventListener('keydown', this.onKey, { capture: true });
    this.layer.addEventListener('keydown', this.keepInside);
  }

  get isOpen(): boolean {
    return !this.layer.hidden;
  }

  open(onClose: () => void): void {
    const state = this.settings.current;
    for (const [key, slider] of this.sliders) {
      slider.value = String(Math.round(state[key] * 100));
      slider.nextElementSibling!.textContent = slider.value;
    }
    this.shake.checked = state.shake;
    this.showFullscreen();
    this.onClose = onClose;
    this.layer.hidden = false;
  }

  close(): void {
    if (this.layer.hidden) return;
    this.layer.hidden = true;
    const done = this.onClose;
    this.onClose = null;
    done?.();
  }

  /**
   * 설정이 열려 있는 동안 키는 설정에만 간다. 설정 안의 칸(음량 막대)을 누르고 있으면 그 칸이 먼저 받고,
   * 창에서 더 퍼지지 않게 막는다. 그 밖에서 눌린 키는 처음부터 막는다.
   */
  private readonly onKey = (event: KeyboardEvent): void => {
    if (this.layer.hidden) return;
    const inside = event.target instanceof Node && this.layer.contains(event.target);
    if (event.code === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.close();
      return;
    }
    if (!inside) event.stopImmediatePropagation();
  };

  private readonly keepInside = (event: KeyboardEvent): void => {
    event.stopPropagation();
  };

  private async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // 전체 화면을 막은 브라우저에서는 그대로 둔다.
    }
  }

  private showFullscreen(): void {
    this.fullscreen.hidden = !document.fullscreenEnabled;
    this.fullscreen.textContent = document.fullscreenElement ? '창 모드로' : '전체 화면';
  }
}
