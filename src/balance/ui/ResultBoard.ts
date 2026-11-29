import type { BattleRecord } from '../sim/BattleRecord';
import type { Observation } from '../sim/observations';
import type { PolicyResult } from '../sim/SimRunner';
import type { SummaryNumbers } from '../sim/SimSummary';
import { el } from '../../ui/dom';

/** 표의 한 열: 무엇을 보여 주고, 클수록 좋은지(아군 입장). */
interface Column {
  readonly label: string;
  readonly help: string;
  readonly read: (s: SummaryNumbers) => number;
  readonly format: (value: number) => string;
}

const pct = (v: number) => (Number.isFinite(v) ? `${Math.round(v * 100)}%` : '–');
const one = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : '–');
const sec = (v: number) => (Number.isFinite(v) ? `${v.toFixed(1)}초` : '–');

const COLUMNS: readonly Column[] = [
  { label: '승률', help: '이긴 판의 비율', read: (s) => s.rates.victory, format: pct },
  { label: '패배', help: '아군이 모두 쓰러진 판의 비율', read: (s) => s.rates.defeat, format: pct },
  {
    label: '시간 초과',
    help: '시간 제한 안에 끝나지 않은 판(보스전은 앞 전투를 끝내 못 이긴 판 포함)',
    read: (s) => s.rates.timeout + s.rates.unreached,
    format: pct,
  },
  {
    label: '이긴 판 시간',
    help: '이긴 판의 평균 전투 시간(게임 속 초, 명령 고르는 시간 제외)',
    read: (s) => s.winSeconds,
    format: sec,
  },
  {
    label: '아군 명령',
    help: '한 판에 아군이 명령을 내린 평균 횟수',
    read: (s) => s.partyTurns,
    format: one,
  },
  { label: '적 공격', help: '한 판에 적이 공격한 평균 횟수', read: (s) => s.enemyTurns, format: one },
  { label: '쓰러짐', help: '한 판에 아군이 쓰러진 평균 횟수', read: (s) => s.knockouts, format: one },
  { label: '회복약', help: '한 판에 쓴 회복약 평균', read: (s) => s.potionsUsed, format: one },
  { label: '남은 HP', help: '이긴 판에서 남은 아군 생명력 비율', read: (s) => s.winHpLeft, format: pct },
];

const COMMAND_NAMES: Record<string, string> = {
  attack: '기본 공격',
  skill: '고유 기술',
  support: '지원',
  guard: '방어',
  potion: '회복약',
};

/** 이름표: 전투원 id → 이름. */
export type NameBook = ReadonlyMap<string, string>;

/**
 * 시뮬레이션 결과 화면. 플레이 방식마다 한 줄로 늘어놓고, 기본 수치로 돌린 결과가 있으면 그 옆에 차이를 보여 준다.
 * 줄을 고르면 그 방식의 자세한 결과(누가 피해를 얼마나 줬는지, 어떤 명령을 썼는지, 전투 시간 분포, 한 판 기록)를 편다.
 */
export class ResultBoard {
  private readonly root = el('section', 'results');
  private readonly notes = el('ul', 'notes');
  private readonly table = el('table', 'matrix');
  private readonly detail = el('div', 'detail');
  private current: readonly PolicyResult[] = [];
  private baseline: readonly PolicyResult[] | null = null;
  private selected: string | null = null;

  private names: NameBook = new Map();

  constructor(
    parent: HTMLElement,
    /** 방식 하나로 nth번째 판을 기록과 함께 돌려 준다. */
    private readonly requestSample: (policy: string, nth: number) => BattleRecord,
  ) {
    const empty = el(
      'p',
      'empty',
      '왼쪽에서 수치를 고치고 「시뮬레이션 돌리기」를 누르면 여기에 결과가 나옵니다.',
    );
    const scroller = el('div', 'matrix-scroll');
    scroller.append(this.table);
    this.root.append(empty, this.notes, scroller, this.detail);
    parent.append(this.root);
  }

  show(
    current: readonly PolicyResult[],
    baseline: readonly PolicyResult[] | null,
    notes: readonly Observation[],
    names: NameBook,
  ): void {
    this.names = names;
    this.current = current;
    this.baseline = baseline;
    this.root.classList.add('filled');
    this.renderNotes(notes);
    this.renderTable();
    if (!this.selected || !current.some((r) => r.policy === this.selected))
      this.selected = current[0]?.policy ?? null;
    this.renderDetail();
  }

  private renderNotes(notes: readonly Observation[]): void {
    this.notes.replaceChildren(
      ...notes.map((note) => {
        return el('li', note.level, note.text);
      }),
    );
  }

  private renderTable(): void {
    const head = el('tr');
    head.append(el('th', '', '플레이 방식'));
    for (const column of COLUMNS) {
      const th = el('th', '', column.label);
      th.title = column.help;
      head.append(th);
    }
    const thead = el('thead');
    thead.append(head);
    const body = el('tbody');
    for (const result of this.current) {
      const row = el('tr');
      row.classList.toggle('on', result.policy === this.selected);
      row.tabIndex = 0;
      row.append(el('th', '', result.label));
      const base = this.baseline?.find((b) => b.policy === result.policy)?.summary;
      for (const column of COLUMNS) {
        const value = column.read(result.summary);
        const cell = el('td', '', column.format(value));
        if (base) {
          const before = column.read(base);
          const same = column.format(before) === column.format(value);
          const hint = el(
            'small',
            same ? 'same' : value > before ? 'more' : 'less',
            same ? '' : `기본 ${column.format(before)}`,
          );
          cell.append(hint);
        }
        row.append(cell);
      }
      const pick = () => {
        this.selected = result.policy;
        this.renderTable();
        this.renderDetail();
      };
      row.addEventListener('click', pick);
      row.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') pick();
      });
      body.append(row);
    }
    this.table.replaceChildren(thead, body);
  }

  private renderDetail(): void {
    const result = this.current.find((r) => r.policy === this.selected);
    if (!result) {
      this.detail.replaceChildren();
      return;
    }
    const s = result.summary;
    const title = el('h3', '', `「${result.label}」 자세히`);

    const fighters = el('div', 'fighters');
    const maxDamage = Math.max(1, ...Object.values(s.dealt), ...Object.values(s.taken));
    for (const [id, dealt] of Object.entries(s.dealt)) {
      const card = el('div', 'fighter');
      const party = id in s.commandShare;
      card.classList.add(party ? 'ally' : 'foe');
      card.append(el('strong', '', this.names.get(id) ?? id));
      card.append(
        bar('준 피해', dealt, maxDamage, 'dealt'),
        bar('받은 피해', s.taken[id] ?? 0, maxDamage, 'taken'),
      );
      const share = s.commandShare[id];
      if (share) {
        const list = el('div', 'share');
        for (const [command, ratio] of Object.entries(share).sort((a, b) => b[1] - a[1])) {
          const chip = el('span', '', `${COMMAND_NAMES[command] ?? command} ${pct(ratio)}`);
          chip.style.setProperty('--w', `${Math.round(ratio * 100)}%`);
          list.append(chip);
        }
        card.append(list);
      }
      fighters.append(card);
    }

    const histogram = el('div', 'histogram');
    const top = Math.max(1, ...s.histogram.map((b) => b.count));
    for (const bin of s.histogram) {
      const column = el('div', 'bin');
      column.title = `${bin.from}~${bin.to}초: ${bin.count}판`;
      const fill = el('i');
      fill.style.height = `${(bin.count / top) * 100}%`;
      column.append(fill, el('span', '', `${bin.from}`));
      histogram.append(column);
    }
    const histTitle = el('h4', '', '전투 시간 분포(게임 속 초)');

    const logTitle = el('h4', '', '한 판 기록');
    const logBox = el('ol', 'log');
    const sampleButton = el('button', 'ghost', '다른 판 보기');
    sampleButton.type = 'button';
    let shown = 0;
    const showSample = () => {
      const record = this.requestSample(result.policy, shown);
      shown += 1;
      logBox.replaceChildren(
        ...record.log.map((line) => {
          const item = el('li', line.side);
          item.append(el('time', '', `${line.time.toFixed(1)}초`), document.createTextNode(line.text));
          return item;
        }),
      );
    };
    sampleButton.addEventListener('click', showSample);
    logTitle.append(sampleButton);
    showSample();

    const extra = el(
      'p',
      'extra',
      `배리어 파괴 평균 ${one(s.barrierBreaks)}번 · 전체 판 평균 시간 ${sec(s.seconds)} · ${s.runs}판 기준`,
    );
    this.detail.replaceChildren(title, extra, fighters, histTitle, histogram, logTitle, logBox);
  }
}

function bar(label: string, value: number, max: number, kind: string): HTMLElement {
  const row = el('div', `bar ${kind}`);
  const track = el('span', 'track');
  const fill = el('i');
  fill.style.width = `${(value / max) * 100}%`;
  track.append(fill);
  row.append(el('span', 'bar-label', label), track, el('span', 'bar-value', value.toFixed(0)));
  return row;
}
