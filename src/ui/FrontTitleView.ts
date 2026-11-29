import type { TitleContent, TitlePick, TitleScreen } from '../game/story/screens';
import { el } from './dom';
import { TwoStepButton } from './twoStep';

/** 첫 화면이 바깥에 알리는 일. */
export interface FrontTitleHooks {
  /** 처음 눌러 메뉴가 열렸다(브라우저가 소리를 허락하는 때). */
  awake(): void;
  /** 설정 창을 연다. 닫히면 done을 부른다. */
  settings(done: () => void): void;
  /** 첫 화면이 걷히기 시작했다. 이제 게임을 진행한다. */
  start(): void;
}

/** 걷히는 데 걸리는 시간(ms). style.css의 .front-title 전환 시간과 같다. */
const FADE_MS = 900;

/**
 * 게임을 켜면 가장 먼저 뜨는 화면: 타이틀 그림과 제목, 그리고 메뉴.
 * 불러오는 동안은 "불러오는 중"을, 다 되면 "아무 키나 눌러 시작"을 보이고, 누르면 메뉴가 열린다.
 * 저장한 여정이 있으면 이야기가 present로 요약을 넘겨주고, 메뉴에 "이어서 하기"가 생긴다.
 * 떠 있는 동안 키는 이 화면만 받는다(뒤의 마을이 움직이지 않게).
 */
export class FrontTitleView implements TitleScreen {
  private readonly layer = el('div', 'front-title');
  private readonly status = el('p', 'front-status', '불러오는 중…');
  private readonly menu = el('div', 'front-menu');
  private readonly resume = el('button', 'front-button primary');
  private readonly saved = el('p', 'front-saved');
  private readonly start = el('button', 'front-button primary');
  private readonly fresh: TwoStepButton;
  private readonly settingsButton = el('button', 'front-button quiet', '설정');
  private ready = false;
  private awake = false;
  private gone = false;
  private busy = false;
  private onPick: ((pick: TitlePick) => void) | null = null;

  constructor(
    parent: HTMLElement,
    private readonly hooks: FrontTitleHooks,
  ) {
    const art = el('div', 'front-art');
    const heading = el('div', 'front-heading');
    heading.append(
      el('small', 'front-kicker', 'NOCTURNE'),
      el('h1', 'front-name', '녹턴'),
      el('p', 'front-sub', '세 개의 서약'),
    );

    this.resume.type = 'button';
    this.resume.replaceChildren(el('kbd', '', 'Enter'), '이어서 하기');
    this.resume.hidden = true;
    this.saved.hidden = true;
    this.start.type = 'button';
    this.start.replaceChildren(el('kbd', '', 'Enter'), '여정 시작');
    // 저장이 있을 때의 새 여정은 저장을 지우므로 두 번 눌러야 한다.
    this.fresh = new TwoStepButton(
      el('button', 'front-button'),
      '새 여정',
      '한 번 더 누르면 저장을 지우고 처음부터',
      () => this.begin('new'),
    );
    this.fresh.element.hidden = true;
    this.settingsButton.type = 'button';
    this.menu.append(this.start, this.resume, this.saved, this.fresh.element, this.settingsButton);
    this.menu.hidden = true;

    heading.append(this.status, this.menu);
    this.layer.append(art, heading);
    parent.append(this.layer);

    this.start.addEventListener('click', () => this.begin('new'));
    this.resume.addEventListener('click', () => this.begin('continue'));
    this.settingsButton.addEventListener('click', () => this.openSettings());
    this.layer.addEventListener('pointerdown', () => this.wake());
    window.addEventListener('keydown', this.onKey, { capture: true });
  }

  /** 게임을 다 불러왔다. */
  markReady(): void {
    this.ready = true;
    if (!this.awake) this.status.textContent = '아무 키나 눌러 시작';
    else this.status.hidden = true;
  }

  /** 불러오지 못했을 때. */
  fail(message: string): void {
    this.status.hidden = false;
    this.status.textContent = message;
    this.menu.hidden = true;
  }

  /** 저장한 여정이 있다: 이어서 하기와 그 요약을 메뉴에 올리고, 새 여정은 두 번 눌러야 하게 한다. */
  present(content: TitleContent, onPick: (pick: TitlePick) => void): void {
    this.onPick = onPick;
    this.start.hidden = true;
    this.fresh.element.hidden = false;
    this.resume.hidden = false;
    this.saved.hidden = false;
    this.saved.textContent = [content.summary, content.savedAt].filter(Boolean).join(' · ');
    this.fresh.reset();
  }

  private wake(): void {
    if (this.awake || this.gone) return;
    this.awake = true;
    this.hooks.awake();
    this.menu.hidden = false;
    this.status.hidden = this.ready;
    if (!this.ready) this.status.textContent = '불러오는 중…';
    this.layer.classList.add('awake');
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (this.gone || this.busy) return;
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (!this.awake) {
      this.wake();
      return;
    }
    if (event.code === 'Enter') {
      event.preventDefault();
      this.begin(this.onPick ? 'continue' : 'new');
    }
  };

  /** 이어서 하기는 바로, 새 여정은 저장이 있으면 두 번 눌러야 이리로 온다. */
  private begin(pick: TitlePick): void {
    if (!this.ready || this.gone) return;
    this.gone = true;
    const done = this.onPick;
    this.onPick = null;
    done?.(pick);
    this.hooks.start();
    this.layer.classList.add('leaving');
    window.setTimeout(() => this.layer.remove(), FADE_MS);
  }

  private openSettings(): void {
    this.busy = true;
    this.hooks.settings(() => {
      this.busy = false;
    });
  }
}
