import { DEFAULT_BALANCE, normalizeBalance, type BalanceSheet } from './BalanceSheet';

/** 문자열을 이름으로 넣고 꺼내는 저장 공간. 브라우저의 localStorage가 이 모양이다. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** 게임이 읽는 '적용한 표'의 저장 이름. */
const APPLIED_KEY = 'nocturne.balance.v1';
/** 시뮬레이터에서 고치는 중인 표(아직 적용 안 함)의 저장 이름. */
export const DRAFT_KEY = 'nocturne.balance.draft.v1';

/**
 * 시뮬레이터에서 '게임에 적용'한 수치 표를 저장하고 꺼낸다.
 * 게임은 켜질 때 이 표를 읽고, 저장된 것이 없으면 저장소의 기본 수치(balance.json)를 쓴다.
 * 저장 공간은 밖에서 받으므로 검사에서는 메모리 저장 공간을 끼운다.
 */
export class BalanceStore {
  constructor(
    private readonly storage: KeyValueStorage | null,
    private readonly key: string = APPLIED_KEY,
  ) {}

  /** 적용해 둔 표가 있는지. */
  get hasOverride(): boolean {
    return this.read() !== null;
  }

  /** 게임이 쓸 표: 적용해 둔 표가 있으면 그것, 없으면 기본 수치. */
  load(): BalanceSheet {
    const raw = this.read();
    return raw === null ? DEFAULT_BALANCE : normalizeBalance(raw);
  }

  /**
   * 표를 저장한다. 기본 수치와 같으면 따로 저장하지 않고 지운다.
   * 저장 공간이 없거나 막혀 있으면(사생활 보호 창 등) false를 돌려주고, 시뮬레이터 화면이 알려 준다.
   */
  save(sheet: BalanceSheet): boolean {
    if (!this.storage) return false;
    if (JSON.stringify(normalizeBalance(sheet)) === JSON.stringify(DEFAULT_BALANCE)) {
      this.clear();
      return true;
    }
    try {
      this.storage.setItem(this.key, JSON.stringify(sheet));
      return true;
    } catch {
      return false;
    }
  }

  /** 적용해 둔 표를 지워 기본 수치로 돌아간다. */
  clear(): void {
    try {
      this.storage?.removeItem(this.key);
    } catch {
      // 지우지 못해도 다음에 읽을 때 다시 시도한다.
    }
  }

  /** 게임이 읽는 표의 저장 이름. 다른 탭에서 바뀌었는지 알아볼 때 쓴다. */
  static get appliedKey(): string {
    return APPLIED_KEY;
  }

  private read(): unknown {
    try {
      const text = this.storage?.getItem(this.key);
      return text ? (JSON.parse(text) as unknown) : null;
    } catch {
      return null;
    }
  }
}

/** 브라우저라면 localStorage, 아니면(검사, 서버) null. */
export function browserStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** 게임이 이번에 켜질 때 쓰는 수치 표. 페이지를 새로 고치면 다시 읽는다. */
export const ACTIVE_BALANCE: BalanceSheet = new BalanceStore(browserStorage()).load();
