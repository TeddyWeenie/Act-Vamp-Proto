import type { BalanceSheet } from '../BalanceSheet';
import { BattleSimulator, type Scenario } from './BattleSimulator';
import type { BattleRecord } from './BattleRecord';
import type { PartyPolicy } from './policies';
import type { SeededRandom } from './Random';
import { SimSummary, type SummaryNumbers } from './SimSummary';

/** 플레이 방식 하나를 만드는 법. */
export interface PolicyMaker {
  readonly id: string;
  readonly label: string;
  readonly create: (random: SeededRandom) => PartyPolicy;
}

/** 플레이 방식 하나로 여러 판 돌린 결과. */
export interface PolicyResult {
  readonly policy: string;
  readonly label: string;
  readonly summary: SummaryNumbers;
}

export interface RunPlan {
  readonly scenario: Scenario;
  readonly policies: readonly PolicyMaker[];
  /** 방식마다 몇 판. */
  readonly runs: number;
  /** 첫 판의 씨앗. 판마다 1씩 늘린다. 두 표를 같은 씨앗으로 돌려야 공정하게 견줄 수 있다. */
  readonly seed: number;
}

/** 한 번에 이만큼 돌리고 화면에 숨 돌릴 틈을 준다. */
const CHUNK = 40;

/**
 * 여러 판을 나눠 돌린다. 브라우저 화면이 멈추지 않도록 조금씩 돌리고 쉬며, 중간에 멈출 수 있다.
 * 시뮬레이터(BattleSimulator)와 결과 모으기(SimSummary)를 잇기만 한다.
 */
export class SimRunner {
  private stopped = false;

  /** 돌리던 것을 멈춘다. 이미 끝낸 방식의 결과는 버리지 않는다. */
  stop(): void {
    this.stopped = true;
  }

  async run(
    sheet: BalanceSheet,
    plan: RunPlan,
    onProgress: (done: number, total: number) => void = () => {},
  ): Promise<PolicyResult[]> {
    this.stopped = false;
    const simulator = new BattleSimulator(sheet);
    const total = plan.policies.length * plan.runs;
    const results: PolicyResult[] = [];
    let done = 0;
    for (const maker of plan.policies) {
      const summary = new SimSummary();
      for (let i = 0; i < plan.runs; i++) {
        if (this.stopped) return results;
        summary.add(simulator.runOnce(plan.scenario, maker.create, plan.seed + i));
        done += 1;
        if (done % CHUNK === 0) {
          onProgress(done, total);
          await pause();
        }
      }
      results.push({ policy: maker.id, label: maker.label, summary: summary.result() });
    }
    onProgress(total, total);
    return results;
  }

  /** 한 판을 기록과 함께 돌린다(자세히 보기). */
  sample(sheet: BalanceSheet, scenario: Scenario, maker: PolicyMaker, seed: number): BattleRecord {
    return new BattleSimulator(sheet).runOnce(scenario, maker.create, seed, true);
  }
}

function pause(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
