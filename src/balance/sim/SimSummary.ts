import type { CommandId } from '../../battle/commands';
import type { BattleRecord, Outcome } from './BattleRecord';

/** 여러 판을 모은 결과. 화면에 보여 주는 숫자는 모두 여기서 나온다. */
export interface SummaryNumbers {
  readonly runs: number;
  readonly rates: Readonly<Record<Outcome, number>>;
  /** 이긴 판만의 평균 전투 시간(초). 이긴 판이 없으면 NaN. */
  readonly winSeconds: number;
  /** 모든 판의 평균. */
  readonly seconds: number;
  readonly partyTurns: number;
  readonly enemyTurns: number;
  readonly knockouts: number;
  readonly potionsUsed: number;
  readonly barrierBreaks: number;
  /** 이긴 판에서 남은 아군 생명력 비율의 평균. */
  readonly winHpLeft: number;
  readonly dealt: Readonly<Record<string, number>>;
  readonly taken: Readonly<Record<string, number>>;
  /** 아군마다 명령을 쓴 비율(0~1). */
  readonly commandShare: Readonly<Record<string, Partial<Record<CommandId, number>>>>;
  /** 전투 시간 분포: 칸마다 판 수. */
  readonly histogram: readonly { readonly from: number; readonly to: number; readonly count: number }[];
}

/**
 * 판 결과를 하나씩 받아 평균과 비율을 낸다. 판마다 결과를 모두 들고 있지 않고 합만 쌓는다
 * (전투 시간만 분포를 그리려고 남긴다).
 */
export class SimSummary {
  private runs = 0;
  private readonly outcomes: Record<Outcome, number> = { victory: 0, defeat: 0, timeout: 0, unreached: 0 };
  private winSecondsSum = 0;
  private winHpSum = 0;
  private sums = { seconds: 0, partyTurns: 0, enemyTurns: 0, knockouts: 0, potionsUsed: 0, barrierBreaks: 0 };
  private readonly dealt: Record<string, number> = {};
  private readonly taken: Record<string, number> = {};
  private readonly commands: Record<string, Partial<Record<CommandId, number>>> = {};
  private readonly durations: number[] = [];

  add(record: BattleRecord): void {
    this.runs += 1;
    this.outcomes[record.outcome] += 1;
    if (record.outcome === 'unreached') return;
    this.durations.push(record.seconds);
    if (record.outcome === 'victory') {
      this.winSecondsSum += record.seconds;
      this.winHpSum += record.partyHpLeft;
    }
    this.sums.seconds += record.seconds;
    this.sums.partyTurns += record.partyTurns;
    this.sums.enemyTurns += record.enemyTurns;
    this.sums.knockouts += record.knockouts;
    this.sums.potionsUsed += record.potionsUsed;
    this.sums.barrierBreaks += record.barrierBreaks;
    for (const [id, value] of Object.entries(record.dealt)) this.dealt[id] = (this.dealt[id] ?? 0) + value;
    for (const [id, value] of Object.entries(record.taken)) this.taken[id] = (this.taken[id] ?? 0) + value;
    for (const [hero, counts] of Object.entries(record.commands)) {
      const into = (this.commands[hero] ??= {});
      for (const [command, n] of Object.entries(counts) as [CommandId, number][]) {
        into[command] = (into[command] ?? 0) + n;
      }
    }
  }

  result(bins = 10): SummaryNumbers {
    const fought = this.durations.length;
    const wins = this.outcomes.victory;
    const avg = (sum: number) => (fought ? sum / fought : 0);
    const perRun = (table: Record<string, number>) =>
      Object.fromEntries(Object.entries(table).map(([id, sum]) => [id, avg(sum)]));
    const share = Object.fromEntries(
      Object.entries(this.commands).map(([hero, counts]) => {
        const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
        return [hero, Object.fromEntries(Object.entries(counts).map(([id, n]) => [id, n / total]))];
      }),
    );
    return {
      runs: this.runs,
      rates: Object.fromEntries(
        Object.entries(this.outcomes).map(([key, n]) => [key, this.runs ? n / this.runs : 0]),
      ) as Record<Outcome, number>,
      winSeconds: wins ? this.winSecondsSum / wins : NaN,
      seconds: avg(this.sums.seconds),
      partyTurns: avg(this.sums.partyTurns),
      enemyTurns: avg(this.sums.enemyTurns),
      knockouts: avg(this.sums.knockouts),
      potionsUsed: avg(this.sums.potionsUsed),
      barrierBreaks: avg(this.sums.barrierBreaks),
      winHpLeft: wins ? this.winHpSum / wins : NaN,
      dealt: perRun(this.dealt),
      taken: perRun(this.taken),
      commandShare: share,
      histogram: this.histogram(bins),
    };
  }

  private histogram(bins: number): SummaryNumbers['histogram'] {
    if (!this.durations.length) return [];
    const max = Math.max(...this.durations);
    const min = Math.min(...this.durations);
    // 판마다 시간이 거의 같으면 칸을 1초 폭으로 잡아 한 칸에 모인다.
    const width = max > min ? (max - min) / bins : 1;
    const round = (value: number) => Math.round(value * 10) / 10;
    const out = Array.from({ length: bins }, (_, i) => ({
      from: round(min + i * width),
      to: round(min + (i + 1) * width),
      count: 0,
    }));
    for (const value of this.durations) {
      out[Math.min(bins - 1, Math.floor((value - min) / width))]!.count += 1;
    }
    while (out.length > 1 && out[out.length - 1]!.count === 0) out.pop();
    return out;
  }
}
