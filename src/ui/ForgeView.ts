import type { GearSlot, PartyMember } from '../battle/PartyMember';
import type { ForgeDesk, ForgeScreen } from '../game/story/screens';
import { digitIndex, el } from './dom';

/** 장비 자리마다 화면에 적는 이름과 강화 효과. */
const SLOT_NOTE: Readonly<Record<GearSlot, string>> = {
  weapon: '강화하면 공격이 오른다',
  armor: '강화하면 배리어 한도가 늘고 그만큼 채워진다',
};

/**
 * 룬 대장간 화면. 위쪽 띠에서 동료를 고르고, 그 동료의 무기와 방어구를 강화하거나 무기 형태를 바꾼다.
 * 무엇을 할 수 있는지와 값은 창구(ForgeDesk)에 묻고, 화면은 그 답을 보여 주기만 한다.
 * 조작: 1~3 또는 ←→로 동료 고르기, 클릭으로 강화, Esc로 닫기.
 */
export class ForgeView implements ForgeScreen {
  private readonly layer = el('div', 'forge layer');
  private readonly tabs = el('div', 'forge-tabs');
  private readonly sheet = el('div', 'forge-sheet');
  private readonly purse = el('p', 'forge-purse');
  private readonly message = el('p', 'forge-message');
  private readonly restButton = el('button', 'forge-rest');
  private readonly closeButton = el('button', 'forge-close');
  private desk: ForgeDesk | null = null;
  private onClose: (() => void) | null = null;
  private chosen = 0;

  constructor(parent: HTMLElement) {
    const card = el('div', 'forge-card panel');
    const head = el('header', 'forge-head');
    head.append(el('small', 'forge-kicker', '회색종 마을 · 룬 대장간'), el('h2', 'forge-title', '장비 정비'));
    this.restButton.type = 'button';
    this.restButton.textContent = '화로 곁에서 쉬기 · 모두 회복';
    this.closeButton.type = 'button';
    this.closeButton.replaceChildren(el('kbd', '', 'Esc'), '나가기');
    const foot = el('footer', 'forge-foot');
    foot.append(this.purse, this.restButton, this.closeButton);
    card.append(head, this.tabs, this.sheet, this.message, foot);
    this.layer.append(card);
    this.layer.hidden = true;
    parent.append(this.layer);

    this.restButton.addEventListener('click', () => {
      this.desk?.rest();
      this.say('화로의 온기에 모두 기운을 되찾았다.');
      this.render();
    });
    this.closeButton.addEventListener('click', () => this.close());
    window.addEventListener('keydown', this.onKey);
  }

  open(desk: ForgeDesk, onClose: () => void): void {
    this.desk = desk;
    this.onClose = onClose;
    this.chosen = 0;
    this.say('');
    this.render();
    this.layer.hidden = false;
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (!this.desk || event.repeat) return;
    const count = this.desk.party.length;
    const digit = digitIndex(event.code);
    if (event.code === 'Escape') this.close();
    else if (event.code === 'ArrowLeft') this.choose((this.chosen + count - 1) % count);
    else if (event.code === 'ArrowRight') this.choose((this.chosen + 1) % count);
    else if (digit >= 0 && digit < count) this.choose(digit);
    else return;
    event.preventDefault();
  };

  private choose(index: number): void {
    this.chosen = index;
    this.say('');
    this.render();
  }

  private render(): void {
    const desk = this.desk;
    if (!desk) return;
    this.tabs.replaceChildren(
      ...desk.party.map((member, i) => {
        const tab = el('button', i === this.chosen ? 'forge-tab chosen' : 'forge-tab');
        tab.type = 'button';
        tab.append(
          el('kbd', '', String(i + 1)),
          el('span', '', member.name),
          el('small', '', `Lv.${member.level}`),
        );
        tab.addEventListener('click', () => this.choose(i));
        return tab;
      }),
    );
    const member = desk.party[this.chosen]!;
    this.sheet.replaceChildren(
      this.stats(member),
      this.gearRow(desk, member, 'weapon', member.weapon),
      this.loadoutRow(desk, member),
      this.gearRow(desk, member, 'armor', member.armor),
    );
    this.purse.replaceChildren(
      el('span', '', `은화 ${desk.supplies.gold}`),
      el('span', '', `혈정석 ${desk.supplies.shards}`),
    );
  }

  private stats(member: PartyMember): HTMLElement {
    const row = el('div', 'forge-stats');
    const stat = (label: string, value: string) => {
      const box = el('div', 'forge-stat');
      box.append(el('small', '', label), el('b', '', value));
      return box;
    };
    row.append(
      stat('생명력', `${member.hp} / ${member.maxHp}`),
      stat('배리어', `${Math.round(member.bp)} / ${member.maxBp}`),
      stat('마력', `${member.mp} / ${member.maxMp}`),
      stat('공격', String(member.attackPower)),
      stat('민첩', String(member.speed)),
    );
    return row;
  }

  private gearRow(desk: ForgeDesk, member: PartyMember, slot: GearSlot, name: string): HTMLElement {
    const level = member.gearLevel(slot);
    const row = el('div', 'forge-row');
    const label = el('div', 'forge-item');
    const title = el('strong', '', slot === 'weapon' && member.heavyWeapon ? `중량형 ${name}` : name);
    title.append(el('span', 'forge-level', ` +${level}`));
    label.append(title, el('small', '', `${SLOT_NOTE[slot]} · 실패 없음 · +${desk.maxLevel}까지`));
    const button = el('button', 'forge-action');
    button.type = 'button';
    const price = desk.price(member, slot);
    if (!price) {
      button.textContent = `최대 강화 +${desk.maxLevel}`;
      button.disabled = true;
    } else {
      button.replaceChildren(
        el('span', '', '강화'),
        el('small', '', `은화 ${price.gold} · 혈정석 ${price.shards}`),
      );
      button.disabled = !desk.canUpgrade(member, slot);
      button.addEventListener('click', () => {
        const reason = desk.upgrade(member, slot);
        this.say(reason ?? `${name} +${member.gearLevel(slot)} 강화 완료!`);
        this.render();
      });
    }
    row.append(label, button);
    return row;
  }

  private loadoutRow(desk: ForgeDesk, member: PartyMember): HTMLElement {
    const row = el('div', 'forge-row');
    const label = el('div', 'forge-item');
    label.append(
      el('strong', '', member.heavyWeapon ? '무기 형태 · 중량형' : '무기 형태 · 표준형'),
      el('small', '', member.heavyWeapon ? '공격이 오르고 민첩이 내려간다' : '균형 잡힌 공격과 민첩'),
    );
    const button = el('button', 'forge-action');
    button.type = 'button';
    button.replaceChildren(
      el('span', '', member.heavyWeapon ? '표준형으로' : '중량형으로'),
      el('small', '', '값 없음'),
    );
    button.addEventListener('click', () => {
      desk.switchWeapon(member);
      this.say(member.heavyWeapon ? '묵직한 날로 바꿔 들었다. 느리지만 세다.' : '가벼운 날로 돌아왔다.');
      this.render();
    });
    row.append(label, button);
    return row;
  }

  private say(text: string): void {
    this.message.textContent = text;
  }

  private close(): void {
    const done = this.onClose;
    if (!done) return;
    this.onClose = null;
    this.desk = null;
    this.layer.hidden = true;
    done();
  }
}
