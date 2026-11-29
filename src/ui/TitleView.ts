import type { TitleContent, TitlePick, TitleScreen } from '../game/story/screens';
import { el } from './dom';
import { TwoStepButton } from './twoStep';

/**
 * 저장한 여정이 있을 때 처음에 뜨는 이어하기 화면. Enter는 이어서 하기.
 * 처음부터는 저장을 지우므로 두 번 눌러야 한다.
 */
export class TitleView implements TitleScreen {
  private readonly layer = el('div', 'title-screen layer');
  private readonly heading = el('h2', 'title-heading');
  private readonly summary = el('p', 'title-summary');
  private readonly savedAt = el('p', 'title-saved');
  private readonly fresh: TwoStepButton;
  private onPick: ((pick: TitlePick) => void) | null = null;

  constructor(parent: HTMLElement) {
    const card = el('div', 'title-card panel');
    const resume = el('button', 'title-button primary');
    resume.type = 'button';
    resume.replaceChildren(el('kbd', '', 'Enter'), '이어서 하기');
    this.fresh = new TwoStepButton(
      el('button', 'title-button quiet'),
      '처음부터 시작',
      '한 번 더 누르면 저장을 지우고 처음부터',
      () => this.pick('new'),
    );
    const actions = el('div', 'title-actions');
    actions.append(resume, this.fresh.element);
    card.append(
      el('small', 'title-kicker', '기록된 여정'),
      this.heading,
      this.summary,
      this.savedAt,
      actions,
    );
    this.layer.append(card);
    this.layer.hidden = true;
    parent.append(this.layer);

    resume.addEventListener('click', () => this.pick('continue'));
    window.addEventListener('keydown', this.onKey);
  }

  present(content: TitleContent, onPick: (pick: TitlePick) => void): void {
    this.heading.textContent = content.heading;
    this.summary.textContent = content.summary;
    this.savedAt.textContent = content.savedAt;
    this.savedAt.hidden = !content.savedAt;
    this.fresh.reset();
    this.onPick = onPick;
    this.layer.hidden = false;
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (!this.onPick || event.repeat) return;
    if (event.code === 'Enter') this.pick('continue');
  };

  private pick(pick: TitlePick): void {
    const done = this.onPick;
    if (!done) return;
    this.onPick = null;
    this.layer.hidden = true;
    done(pick);
  }
}
