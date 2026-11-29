import type { EndingContent, EndingPick, EndingScreen } from '../game/story/screens';
import { el } from './dom';
import { TwoStepButton } from './twoStep';

/** 장면이 끝날 때 누르던 키로 곧바로 닫히지 않도록, 뜬 뒤 이만큼은 키 입력을 받지 않는다(ms). */
const KEY_GUARD_MS = 700;

/**
 * 장을 마쳤을 때의 결말 화면. 고른 길의 그림 위에 장 이름과 맺음말을 얹는다.
 * Enter는 마을로 돌아가기, J는 수첩 보기. 처음부터 다시는 실수로 저장을 지우지 않도록 두 번 눌러야 한다.
 */
export class EndingView implements EndingScreen {
  private readonly layer = el('div', 'ending layer');
  private readonly image = el('img', 'ending-image');
  private readonly chapter = el('small', 'ending-chapter');
  private readonly eyebrow = el('p', 'ending-eyebrow');
  private readonly heading = el('h2', 'ending-heading');
  private readonly body = el('p', 'ending-body');
  private readonly reward = el('p', 'ending-reward');
  private readonly next = el('p', 'ending-next');
  private readonly restart: TwoStepButton;
  private onPick: ((pick: EndingPick) => void) | null = null;
  private shownAt = 0;

  constructor(parent: HTMLElement) {
    const card = el('div', 'ending-card panel');
    const figure = el('figure', 'ending-figure');
    figure.append(this.image);
    const text = el('div', 'ending-text');
    const explore = el('button', 'ending-button primary');
    explore.type = 'button';
    explore.replaceChildren(el('kbd', '', 'Enter'), '마을로 돌아가기');
    const journal = el('button', 'ending-button');
    journal.type = 'button';
    journal.replaceChildren(el('kbd', '', 'J'), '여행 수첩');
    this.restart = new TwoStepButton(
      el('button', 'ending-button quiet'),
      '새로운 여정',
      '한 번 더 누르면 저장을 지우고 처음부터',
      () => this.pick('restart'),
    );
    const actions = el('div', 'ending-actions');
    actions.append(explore, journal, this.restart.element);
    text.append(this.chapter, this.eyebrow, this.heading, this.body, this.reward, this.next, actions);
    card.append(figure, text);
    this.layer.append(card);
    this.layer.hidden = true;
    parent.append(this.layer);

    explore.addEventListener('click', () => this.pick('explore'));
    journal.addEventListener('click', () => this.pick('journal'));
    window.addEventListener('keydown', this.onKey);
  }

  present(content: EndingContent, onPick: (pick: EndingPick) => void): void {
    this.image.src = content.image;
    this.image.alt = content.caption;
    this.chapter.textContent = content.chapter;
    this.eyebrow.textContent = content.eyebrow;
    this.heading.textContent = content.heading;
    this.body.textContent = content.body;
    this.reward.textContent = content.reward;
    this.next.textContent = content.next;
    this.restart.reset();
    this.onPick = onPick;
    this.shownAt = performance.now();
    this.layer.hidden = false;
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (!this.onPick || event.repeat || performance.now() - this.shownAt < KEY_GUARD_MS) return;
    if (event.code === 'Enter' || event.code === 'Escape') this.pick('explore');
    else if (event.code === 'KeyJ') this.pick('journal');
  };

  private pick(pick: EndingPick): void {
    const done = this.onPick;
    if (!done) return;
    this.onPick = null;
    this.layer.hidden = true;
    done(pick);
  }
}
