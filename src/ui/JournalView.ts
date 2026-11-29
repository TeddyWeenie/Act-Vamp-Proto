import type { JournalPage, JournalScreen } from '../game/story/screens';
import { digitIndex, el } from './dom';

/** 펴자마자 J가 닫기로 읽히지 않도록, 편 뒤 이만큼은 닫는 키를 받지 않는다(ms). */
const KEY_GUARD_MS = 250;

/**
 * 여행 수첩. 위쪽 탭으로 쪽을 넘기고(1~3, ←→), J나 Esc로 닫는다.
 * 무엇을 적을지는 수첩(JournalBook)이 정하고, 화면은 받은 쪽을 그대로 보여 준다.
 */
export class JournalView implements JournalScreen {
  private readonly layer = el('div', 'journal layer');
  private readonly tabs = el('div', 'journal-tabs');
  private readonly sheet = el('div', 'journal-sheet');
  private pages: readonly JournalPage[] = [];
  private chosen = 0;
  private onClose: (() => void) | null = null;
  private shownAt = 0;

  constructor(parent: HTMLElement) {
    const card = el('div', 'journal-card panel');
    const head = el('header', 'journal-head');
    const close = el('button', 'journal-close');
    close.type = 'button';
    close.replaceChildren(el('kbd', '', 'J'), '닫기');
    close.addEventListener('click', () => this.close());
    head.append(el('h2', 'journal-title', '여행 수첩'), close);
    card.append(head, this.tabs, this.sheet);
    this.layer.append(card);
    this.layer.hidden = true;
    parent.append(this.layer);
    window.addEventListener('keydown', this.onKey);
  }

  open(pages: readonly JournalPage[], onClose: () => void): void {
    this.pages = pages;
    this.chosen = 0;
    this.onClose = onClose;
    this.shownAt = performance.now();
    this.render();
    this.layer.hidden = false;
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (!this.onClose || event.repeat) return;
    const count = this.pages.length;
    const digit = digitIndex(event.code);
    if (event.code === 'Escape' || event.code === 'KeyJ') {
      if (performance.now() - this.shownAt < KEY_GUARD_MS) return;
      this.close();
    } else if (event.code === 'ArrowLeft') this.choose((this.chosen + count - 1) % count);
    else if (event.code === 'ArrowRight') this.choose((this.chosen + 1) % count);
    else if (digit >= 0 && digit < count) this.choose(digit);
    else return;
    event.preventDefault();
  };

  private choose(index: number): void {
    this.chosen = index;
    this.render();
  }

  private render(): void {
    this.tabs.replaceChildren(
      ...this.pages.map((page, i) => {
        const tab = el('button', i === this.chosen ? 'journal-tab chosen' : 'journal-tab');
        tab.type = 'button';
        tab.replaceChildren(el('kbd', '', String(i + 1)), page.label);
        tab.addEventListener('click', () => this.choose(i));
        return tab;
      }),
    );
    const page = this.pages[this.chosen];
    this.sheet.replaceChildren(
      ...(page?.entries ?? []).map((entry) => {
        const block = el('section', 'journal-entry');
        if (entry.sub) block.append(el('small', 'journal-sub', entry.sub));
        block.append(el('h3', 'journal-entry-title', entry.title), el('p', 'journal-body', entry.body));
        return block;
      }),
    );
    this.sheet.scrollTop = 0;
  }

  private close(): void {
    const done = this.onClose;
    if (!done) return;
    this.onClose = null;
    this.layer.hidden = true;
    done();
  }
}
