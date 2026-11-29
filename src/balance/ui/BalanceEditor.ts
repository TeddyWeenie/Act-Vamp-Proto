import { el } from '../../ui/dom';
import { DEFAULT_BALANCE, readPath, withValue, type BalanceSheet } from '../BalanceSheet';
import type { Field, FieldSection } from './fields';

/**
 * 수치 표를 고치는 화면. 탭(아군 / 적과 보상 / 전투 규칙)마다 카드를 늘어놓고, 칸마다 숫자 입력을 단다.
 * 기본값과 다른 칸은 표시하고 기본값을 옆에 보여 준다. 표 자체는 바꾸지 않고, 고칠 때마다 새 표를 만들어 알린다.
 */
export class BalanceEditor {
  private sheetValue: BalanceSheet;
  private readonly inputs = new Map<
    string,
    { input: HTMLInputElement; row: HTMLElement; base: HTMLElement }
  >();
  private readonly tabs = new Map<
    string,
    { button: HTMLButtonElement; panel: HTMLElement; badge: HTMLElement }
  >();
  private readonly changedCount: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly sections: readonly FieldSection[],
    initial: BalanceSheet,
    private readonly onChange: (sheet: BalanceSheet) => void,
  ) {
    this.sheetValue = initial;
    const root = el('section', 'editor');
    const head = el('div', 'editor-head');
    const tabBar = el('div', 'tabs');
    tabBar.setAttribute('role', 'tablist');
    this.changedCount = el('span', 'changed-count');
    head.append(tabBar, this.changedCount);
    root.append(head);

    for (const section of sections) {
      const button = el('button', 'tab', section.title);
      button.type = 'button';
      button.setAttribute('role', 'tab');
      const badge = el('span', 'tab-badge');
      button.append(badge);
      const panel = el('div', 'tab-panel');
      panel.setAttribute('role', 'tabpanel');
      for (const group of section.groups) {
        const card = el('div', 'card');
        const title = el('h3', '', group.title);
        if (group.subtitle) title.append(el('small', '', group.subtitle));
        card.append(title);
        for (const field of group.fields) card.append(this.row(field));
        panel.append(card);
      }
      button.addEventListener('click', () => this.show(section.id));
      tabBar.append(button);
      root.append(panel);
      this.tabs.set(section.id, { button, panel, badge });
    }
    parent.append(root);
    this.show(sections[0]!.id);
    this.refresh();
  }

  get sheet(): BalanceSheet {
    return this.sheetValue;
  }

  /** 다른 표(불러온 파일, 기본값)로 바꾼다. */
  load(sheet: BalanceSheet): void {
    this.sheetValue = sheet;
    this.refresh();
    this.onChange(sheet);
  }

  private show(id: string): void {
    for (const [key, tab] of this.tabs) {
      const on = key === id;
      tab.button.classList.toggle('on', on);
      tab.button.setAttribute('aria-selected', String(on));
      tab.panel.hidden = !on;
    }
  }

  private row(field: Field): HTMLElement {
    const row = el('label', 'field');
    const name = el('span', 'field-name', field.label);
    if (field.help) {
      row.title = field.help;
      name.append(el('small', '', field.help));
    }
    const input = el('input');
    input.type = 'number';
    input.step = 'any';
    input.inputMode = 'decimal';
    const base = el('span', 'field-base');
    const reset = el('button', 'field-reset', '↺');
    reset.type = 'button';
    reset.title = '기본값으로';
    reset.addEventListener('click', (event) => {
      event.preventDefault();
      this.set(field.path, readPath(DEFAULT_BALANCE, field.path)!);
    });
    input.addEventListener('input', () => {
      const value = input.valueAsNumber;
      if (Number.isFinite(value)) this.set(field.path, value);
    });
    input.addEventListener('blur', () => this.refresh());
    const box = el('span', 'field-input');
    box.append(input, reset);
    row.append(name, box, base);
    this.inputs.set(field.path, { input, row, base });
    return row;
  }

  private set(path: string, value: number): void {
    this.sheetValue = withValue(this.sheetValue, path, value);
    this.refresh(path);
    this.onChange(this.sheetValue);
  }

  /** 칸마다 값과 '바뀜' 표시를 맞춘다. editing은 지금 치고 있는 칸이라 값을 덮어쓰지 않는다. */
  private refresh(editing?: string): void {
    const changedBySection = new Map<string, number>();
    let total = 0;
    for (const section of this.sections) {
      let count = 0;
      for (const group of section.groups) {
        for (const field of group.fields) {
          const entry = this.inputs.get(field.path)!;
          const value = readPath(this.sheetValue, field.path)!;
          const base = readPath(DEFAULT_BALANCE, field.path)!;
          if (field.path !== editing && document.activeElement !== entry.input)
            entry.input.value = String(value);
          const changed = value !== base;
          entry.row.classList.toggle('changed', changed);
          entry.row.classList.toggle('up', changed && value > base);
          entry.row.classList.toggle('down', changed && value < base);
          entry.base.textContent = changed ? `기본 ${base}` : '';
          if (changed) count += 1;
        }
      }
      changedBySection.set(section.id, count);
      total += count;
    }
    for (const [id, tab] of this.tabs) {
      const count = changedBySection.get(id) ?? 0;
      tab.badge.textContent = count ? String(count) : '';
    }
    this.changedCount.textContent = total ? `기본값과 다른 칸 ${total}개` : '모두 기본값';
  }
}
