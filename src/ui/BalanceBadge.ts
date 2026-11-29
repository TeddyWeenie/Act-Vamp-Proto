import { BalanceStore } from '../balance/BalanceStore';
import { el } from './dom';

/**
 * 게임 화면 구석의 작은 알림: 시뮬레이터에서 적용한 시험 수치로 도는 중인지 알려 주고,
 * 다른 탭에서 수치를 새로 적용하면 "새로 고침하면 적용"을 띄운다. 기본 수치로 돌 때는 아무것도 보이지 않는다.
 */
export class BalanceBadge {
  private readonly root = el('div', 'balance-badge');
  private readonly text = el('span');

  constructor(
    parent: HTMLElement,
    private readonly store: BalanceStore,
    private readonly usingOverride: boolean,
  ) {
    const open = el('a', '', '시뮬레이터');
    open.href = './balance';
    open.target = 'nocturne-balance';
    const reload = el('button', '', '새로 고침');
    reload.type = 'button';
    reload.addEventListener('click', () => location.reload());
    this.root.append(this.text, open, reload);
    parent.append(this.root);
    this.show(false);
    window.addEventListener('storage', (event) => {
      if (event.key === BalanceStore.appliedKey) this.show(true);
    });
  }

  private show(changedSinceStart: boolean): void {
    const now = this.store.hasOverride;
    this.root.hidden = !this.usingOverride && !changedSinceStart;
    this.root.classList.toggle('stale', changedSinceStart);
    this.text.textContent = changedSinceStart
      ? now
        ? '새 전투 수치가 적용되었습니다. 새로 고침하면 반영됩니다.'
        : '기본 수치로 되돌렸습니다. 새로 고침하면 반영됩니다.'
      : '시험 전투 수치로 도는 중';
  }
}
