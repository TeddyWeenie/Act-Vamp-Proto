/** 저장 글자 하나를 넣고 꺼내는 곳. 브라우저 저장소든 검사용 메모리든 같은 약속을 따른다. */
export interface SaveStore {
  read(): string | null;
  write(text: string): void;
  clear(): void;
}

/** 검사와 저장소가 막힌 브라우저에서 쓰는 메모리 저장소. 창을 닫으면 사라진다. */
export class MemorySaveStore implements SaveStore {
  private text: string | null;

  constructor(initial: string | null = null) {
    this.text = initial;
  }

  read(): string | null {
    return this.text;
  }

  write(text: string): void {
    this.text = text;
  }

  clear(): void {
    this.text = null;
  }
}

/** 이 브라우저의 localStorage 한 칸. 사생활 보호 창처럼 저장소가 막혀 있으면 조용히 실패한다. */
export class BrowserSaveStore implements SaveStore {
  constructor(
    private readonly storage: Storage,
    private readonly key: string,
  ) {}

  read(): string | null {
    try {
      return this.storage.getItem(this.key);
    } catch {
      return null;
    }
  }

  write(text: string): void {
    try {
      this.storage.setItem(this.key, text);
    } catch {
      // 저장소가 가득 찼거나 막혔다. 게임은 계속한다.
    }
  }

  clear(): void {
    try {
      this.storage.removeItem(this.key);
    } catch {
      // 위와 같다.
    }
  }
}

/** 이 게임의 저장 칸 이름. 3D 프로토타입 때 저장과 섞이지 않게 새 이름을 쓴다. */
export const SAVE_KEY = 'nocturne.save.v2';

/** 브라우저면 localStorage를, 아니면(검사, 저장소 없음) 메모리를 쓴다. */
export function defaultSaveStore(): SaveStore {
  try {
    if (typeof localStorage !== 'undefined') return new BrowserSaveStore(localStorage, SAVE_KEY);
  } catch {
    // 저장소에 손대는 것만으로 오류가 나는 브라우저가 있다.
  }
  return new MemorySaveStore();
}
