/** 무작위 수를 내는 것. 시뮬레이터는 이 약속에만 기대므로 검사에서는 정해진 수를 끼울 수 있다. */
export interface RandomSource {
  /** 0 이상 1 미만. */
  next(): number;
}

/**
 * 씨앗(seed)이 같으면 늘 같은 순서의 수를 내는 무작위 수(mulberry32).
 * 같은 씨앗으로 다시 돌리면 같은 결과가 나와, 수치만 바꿨을 때의 차이를 공정하게 견줄 수 있다.
 */
export class SeededRandom implements RandomSource {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** min 이상 max 미만의 수. */
  between(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** 목록에서 하나를 고른다. */
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)]!;
  }
}
