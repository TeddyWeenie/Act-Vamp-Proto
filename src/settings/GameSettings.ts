import type { KeyValueStorage } from '../balance/BalanceStore';

/** 플레이어가 고치는 설정. 음량은 0~1이다. */
export interface SettingsState {
  readonly master: number;
  readonly music: number;
  readonly sfx: number;
  /** 센 타격 때 화면 흔들림. 멀미가 나면 끈다. */
  readonly shake: boolean;
}

export const DEFAULT_SETTINGS: SettingsState = { master: 0.8, music: 0.6, sfx: 0.8, shake: true };

const KEY = 'nocturne.settings.v1';

/**
 * 설정을 들고 있다가 바뀌면 듣는 쪽(소리, 화면)에 알린다. 브라우저 저장 공간에 남겨 다음에 켤 때도 그대로다.
 * 저장 공간을 쓸 수 없으면(개인 정보 보호 모드 등) 이번 판 동안만 기억한다.
 */
export class GameSettings {
  private state: SettingsState;
  private readonly listeners = new Set<(state: SettingsState) => void>();

  constructor(private readonly storage: KeyValueStorage | null) {
    this.state = GameSettings.read(storage);
  }

  get current(): SettingsState {
    return this.state;
  }

  /** 바꿀 칸만 넘긴다. 음량은 0~1로 자른다. */
  update(change: Partial<SettingsState>): void {
    const next = { ...this.state, ...change };
    this.state = {
      master: clamp01(next.master),
      music: clamp01(next.music),
      sfx: clamp01(next.sfx),
      shake: Boolean(next.shake),
    };
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.state));
    } catch {
      // 저장하지 못해도 이번 판에는 그대로 쓴다.
    }
    for (const listener of this.listeners) listener(this.state);
  }

  /** 바뀔 때마다 부른다. 지금 값으로 한 번 바로 부른다. 그만 들으려면 돌려준 함수를 부른다. */
  watch(listener: (state: SettingsState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  private static read(storage: KeyValueStorage | null): SettingsState {
    try {
      const raw: unknown = JSON.parse(storage?.getItem(KEY) ?? 'null');
      if (typeof raw !== 'object' || raw === null) return DEFAULT_SETTINGS;
      const saved = raw as Partial<Record<keyof SettingsState, unknown>>;
      const number = (value: unknown, fallback: number) =>
        typeof value === 'number' && Number.isFinite(value) ? clamp01(value) : fallback;
      return {
        master: number(saved.master, DEFAULT_SETTINGS.master),
        music: number(saved.music, DEFAULT_SETTINGS.music),
        sfx: number(saved.sfx, DEFAULT_SETTINGS.sfx),
        shake: typeof saved.shake === 'boolean' ? saved.shake : DEFAULT_SETTINGS.shake,
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
