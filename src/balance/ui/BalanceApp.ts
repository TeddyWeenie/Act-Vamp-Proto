import { el } from '../../ui/dom';
import type { Faction } from '../../data/chapter1';
import { ENCOUNTER_ORDER, encounterSpecs, encounterTitle, type EncounterId } from '../../data/encounters';
import { heroSpecs } from '../../data/party';
import { DEFAULT_BALANCE, diffBalance, normalizeBalance, type BalanceSheet } from '../BalanceSheet';
import { BalanceStore } from '../BalanceStore';
import type { Scenario } from '../sim/BattleSimulator';
import type { ForgePlan } from '../sim/Journey';
import { observe } from '../sim/observations';
import { PARTY_POLICIES } from '../sim/policies';
import { SimRunner, type PolicyResult, type RunPlan } from '../sim/SimRunner';
import { BalanceEditor } from './BalanceEditor';
import { FIELD_SECTIONS } from './fields';
import { ResultBoard } from './ResultBoard';

const CHOICES: readonly { readonly id: Faction | ''; readonly label: string }[] = [
  { id: 'wolf', label: '방호선(볼프 쪽)' },
  { id: 'human', label: '주민 대피(에다 쪽)' },
  { id: 'vampire', label: '계약 조사(리시엔 쪽)' },
  { id: '', label: '고르지 않음' },
];
const FORGE_PLANS: readonly { readonly id: ForgePlan; readonly label: string }[] = [
  { id: 'all', label: '가진 만큼 무기·방어구' },
  { id: 'weapons', label: '무기만' },
  { id: 'none', label: '강화 안 함' },
];
const RUN_COUNTS = [50, 200, 500, 1000];

/**
 * 전투 밸런스 시뮬레이터 화면 전체. 수치 편집(BalanceEditor), 반복 전투(SimRunner), 결과(ResultBoard),
 * 저장(BalanceStore)을 이어 붙이기만 한다.
 * - 「시뮬레이션 돌리기」: 고친 수치와 기본 수치를 같은 씨앗으로 돌려 나란히 보여 준다.
 * - 「게임에 적용」: 이 브라우저의 게임이 다음에 켜질 때부터 고친 수치로 싸운다.
 * - 「파일로 내보내기」: 모두에게(배포판) 반영하려면 이 파일을 src/data/balance.json 자리에 넣는다.
 */
export class BalanceApp {
  private readonly runner = new SimRunner();
  private readonly editor: BalanceEditor;
  private readonly board: ResultBoard;
  private readonly status = el('p', 'status');
  private readonly progress = el('progress');
  private readonly appliedBadge = el('span', 'applied-badge');
  private readonly runButton = el('button', 'primary', '시뮬레이션 돌리기');
  private readonly encounter = el('select');
  private readonly choice = el('select');
  private readonly sidequest = el('input');
  private readonly forge = el('select');
  private readonly runs = el('select');
  private readonly timeLimit = el('input');
  private readonly seed = el('input');
  private readonly compare = el('input');
  private running = false;
  private lastPlan: RunPlan | null = null;

  constructor(
    parent: HTMLElement,
    private readonly applied: BalanceStore,
    private readonly draft: BalanceStore,
  ) {
    const header = el('header', 'top');
    const brand = el('div', 'brand');
    brand.append(el('h1', '', '전투 밸런스 시뮬레이터'), el('p', '', '녹턴: 세 개의 서약 · 제1장'));
    const actions = el('div', 'actions');
    const apply = button('게임에 적용', 'accent', () => this.apply());
    const unapply = button('게임을 기본 수치로', 'ghost', () => this.unapply());
    const open = el('a', 'ghost button', '게임 열기 ↗');
    open.href = './';
    open.target = 'nocturne-game';
    const exportButton = button('파일로 내보내기', 'ghost', () => this.exportFile());
    const importButton = button('파일 불러오기', 'ghost', () => this.importFile());
    const reset = button('모두 기본값', 'ghost', () => this.editor.load(DEFAULT_BALANCE));
    actions.append(this.appliedBadge, apply, unapply, open, exportButton, importButton, reset);
    header.append(brand, actions);

    const main = el('main', 'layout');
    const left = el('div', 'col-edit');
    const right = el('div', 'col-sim');
    main.append(left, right);
    parent.append(header, main);

    this.editor = new BalanceEditor(
      left,
      FIELD_SECTIONS,
      draft.hasOverride ? draft.load() : applied.load(),
      (sheet) => this.edited(sheet),
    );

    right.append(this.controls(), this.status);
    this.progress.hidden = true;
    right.append(this.progress);
    this.board = new ResultBoard(right, (policy, nth) => this.sample(policy, nth));
    this.refreshApplied();
    window.addEventListener('storage', (event) => {
      if (event.key === BalanceStore.appliedKey) this.refreshApplied();
    });
  }

  private controls(): HTMLElement {
    const box = el('div', 'controls card');
    box.append(el('h3', '', '어떤 전투를 돌릴까'));
    for (const id of ENCOUNTER_ORDER) this.encounter.append(option(id, encounterTitle(id)));
    for (const choice of CHOICES) this.choice.append(option(choice.id, choice.label));
    for (const plan of FORGE_PLANS) this.forge.append(option(plan.id, plan.label));
    this.sidequest.type = 'checkbox';
    this.sidequest.checked = true;
    for (const count of RUN_COUNTS) this.runs.append(option(String(count), `${count}판씩`));
    this.runs.value = '200';
    this.timeLimit.type = 'number';
    this.timeLimit.value = '180';
    this.timeLimit.min = '10';
    this.seed.type = 'number';
    this.seed.value = '1';
    this.compare.type = 'checkbox';
    this.compare.checked = true;

    const grid = el('div', 'control-grid');
    grid.append(
      labeled(
        '전투',
        this.encounter,
        '뒤 전투는 앞 전투를 같은 방식으로 이기고 보상·레벨업을 받은 뒤에 싸웁니다. 순서: 첫 전투 → 곁가지 → 보스전.',
      ),
      labeled('첫 선택', this.choice, '오린 앞에서 고른 쪽의 보탬이 들어갑니다.'),
      labeled(
        '곁가지 전투·주민 선물',
        this.sidequest,
        '보스전 전에 물레방앗간 곁가지 전투를 이기고 주민 네 명의 선물을 받습니다.',
      ),
      labeled('보스전 전 대장간', this.forge, '가진 은화·혈정석으로 싼 강화부터 살 수 있는 만큼 삽니다.'),
      labeled('판 수', this.runs, '플레이 방식마다 이만큼 돌립니다.'),
      labeled('시간 제한(초)', this.timeLimit, '게임 속 시간으로 이만큼 지나면 시간 초과로 봅니다.'),
      labeled('씨앗', this.seed, '같은 씨앗이면 같은 결과가 나옵니다. 바꾸면 다른 판들로 다시 돌립니다.'),
      labeled('기본 수치와 비교', this.compare, '같은 조건으로 기본 수치도 돌려 차이를 보여 줍니다.'),
    );
    this.runButton.type = 'button';
    this.runButton.addEventListener('click', () =>
      this.running ? this.runner.stop() : void this.simulate(),
    );
    const policies = el(
      'p',
      'policy-note',
      `플레이 방식 ${PARTY_POLICIES.length}가지(${PARTY_POLICIES.map((p) => p.label).join(', ')})로 모두 돌립니다. 판마다 프레임 길이가 조금씩 달라 적이 노리는 대상이 게임처럼 바뀝니다.`,
    );
    box.append(grid, policies, this.runButton);
    return box;
  }

  private scenario(): Scenario {
    const limit = Number(this.timeLimit.value);
    return {
      encounter: this.encounter.value as EncounterId,
      choice: (this.choice.value || null) as Faction | null,
      timeLimit: Number.isFinite(limit) && limit >= 10 ? limit : 180,
      route: { sidequest: this.sidequest.checked, forge: this.forge.value as ForgePlan },
    };
  }

  private async simulate(): Promise<void> {
    const plan: RunPlan = {
      scenario: this.scenario(),
      policies: PARTY_POLICIES,
      runs: Number(this.runs.value),
      seed: Math.floor(Number(this.seed.value) || 1),
    };
    const sheet = this.editor.sheet;
    const withBaseline = this.compare.checked && diffBalance(sheet, DEFAULT_BALANCE).length > 0;
    this.running = true;
    this.runButton.textContent = '멈추기';
    this.progress.hidden = false;
    this.progress.value = 0;
    const started = performance.now();
    try {
      const steps = withBaseline ? 2 : 1;
      const current = await this.runner.run(sheet, plan, (done, total) => {
        this.progress.value = done / total / steps;
        this.status.textContent = `고친 수치로 돌리는 중… ${done}/${total}판`;
      });
      let baseline: PolicyResult[] | null = null;
      if (withBaseline && current.length === plan.policies.length) {
        baseline = await this.runner.run(DEFAULT_BALANCE, plan, (done, total) => {
          this.progress.value = 0.5 + done / total / 2;
          this.status.textContent = `기본 수치로 돌리는 중… ${done}/${total}판`;
        });
        if (baseline.length !== plan.policies.length) baseline = null;
      }
      if (current.length) {
        this.lastPlan = plan;
        this.board.show(current, baseline, observe(current), nameBook(plan.scenario.encounter));
        const seconds = ((performance.now() - started) / 1000).toFixed(1);
        const total = current.length * plan.runs * (baseline ? 2 : 1);
        this.status.textContent = `${total}판을 ${seconds}초에 돌렸습니다.${baseline ? ' 작은 글씨는 기본 수치의 결과입니다.' : ''}`;
      } else {
        this.status.textContent = '멈췄습니다.';
      }
    } finally {
      this.running = false;
      this.runButton.textContent = '시뮬레이션 돌리기';
      this.progress.hidden = true;
    }
  }

  private sample(policy: string, nth: number) {
    const plan = this.lastPlan!;
    const maker = PARTY_POLICIES.find((p) => p.id === policy)!;
    return this.runner.sample(this.editor.sheet, plan.scenario, maker, plan.seed + nth);
  }

  private edited(sheet: BalanceSheet): void {
    this.draft.save(sheet);
    this.refreshApplied();
  }

  private apply(): void {
    const ok = this.applied.save(this.editor.sheet);
    this.status.textContent = ok
      ? '게임에 적용했습니다. 게임을 새로 열거나 새로 고침하면 이 수치로 싸웁니다(이 브라우저에서만).'
      : '이 브라우저는 저장 공간을 쓸 수 없어 적용하지 못했습니다. 「파일로 내보내기」를 써 주세요.';
    this.refreshApplied();
  }

  private unapply(): void {
    this.applied.clear();
    this.status.textContent =
      '게임을 저장소의 기본 수치로 되돌렸습니다. 고치던 수치는 이 화면에 남아 있습니다.';
    this.refreshApplied();
  }

  /** 지금 게임이 어떤 수치로 도는지 머리띠에 보여 준다. */
  private refreshApplied(): void {
    const game = this.applied.load();
    const changed = diffBalance(game, DEFAULT_BALANCE).length;
    const same = JSON.stringify(game) === JSON.stringify(this.editor?.sheet ?? game);
    this.appliedBadge.textContent = changed
      ? `게임: 시험 수치 ${changed}칸${same ? '' : ' · 지금 화면과 다름'}`
      : `게임: 기본 수치${same ? '' : ' · 지금 화면과 다름'}`;
    this.appliedBadge.classList.toggle('dirty', !same);
  }

  private exportFile(): void {
    const blob = new Blob([`${JSON.stringify(this.editor.sheet, null, 2)}\n`], { type: 'application/json' });
    const link = el('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'balance.json';
    link.click();
    URL.revokeObjectURL(link.href);
    this.status.textContent =
      'balance.json을 내려받았습니다. 모두가 쓰는 기본 수치로 만들려면 이 파일을 src/data/balance.json 자리에 넣어 주세요(Claude에게 맡겨도 됩니다).';
  }

  private importFile(): void {
    const input = el('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        this.editor.load(normalizeBalance(JSON.parse(await file.text())));
        this.status.textContent = `${file.name}을 불러왔습니다. 모르는 칸은 버리고 빠진 칸은 기본값으로 채웠습니다.`;
      } catch {
        this.status.textContent = '파일을 읽지 못했습니다. 내보내기로 만든 JSON 파일인지 확인해 주세요.';
      }
    });
    input.click();
  }
}

/** 전투원 id → 이름. 적 id(e0, e1)는 전투마다 다른 적이라 전투를 받아 만든다. */
function nameBook(encounter: EncounterId): Map<string, string> {
  const names = new Map<string, string>();
  for (const hero of heroSpecs(DEFAULT_BALANCE)) names.set(hero.id, hero.name);
  for (const enemy of encounterSpecs(DEFAULT_BALANCE)[encounter].enemies) names.set(enemy.id, enemy.name);
  return names;
}

function button(text: string, kind: string, onClick: () => void): HTMLButtonElement {
  const node = el('button', kind, text);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function option(value: string, text: string): HTMLOptionElement {
  const node = el('option', '', text);
  node.value = value;
  return node;
}

function labeled(text: string, control: HTMLElement, help: string): HTMLElement {
  const label = el('label', 'control');
  label.title = help;
  label.append(el('span', '', text), control, el('small', '', help));
  return label;
}
