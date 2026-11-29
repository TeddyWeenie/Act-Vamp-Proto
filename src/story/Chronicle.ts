import type { Faction } from '../data/chapter1';
import type { CampaignState } from './Campaign';

/** 여정 기록에 쓰는 문장들. 진행 단계마다 한 줄씩 늘어난다. */
export interface ChronicleText {
  /** 기록관을 만나 사건을 들었을 때. */
  readonly met: string;
  /** 누구의 지원을 받기로 했는지. */
  readonly choice: Readonly<Record<Faction, string>>;
  /** 동력로 앞 첫 전투를 이겼을 때. */
  readonly firstVictory: string;
  /** 보스를 쓰러뜨렸을 때. */
  readonly boss: string;
  /** 한 번만 일어나는 일(곁가지 전투 등)의 표시마다 덧붙는 줄. */
  readonly marks?: Readonly<Record<string, string>>;
  /** 아직 아무 일도 없을 때. */
  readonly empty: string;
}

/**
 * 여정 기록. 따로 적어 두지 않고 진행 단계와 첫 선택에서 그때그때 다시 쓴다.
 * 그래서 저장 형식을 늘리지 않아도 이어하기 뒤에 같은 기록이 나온다.
 */
export class Chronicle {
  constructor(private readonly text: ChronicleText) {}

  lines(state: Pick<CampaignState, 'stage' | 'choice' | 'marks'>): string[] {
    const { stage, choice } = state;
    if (stage < 1) return [this.text.empty];
    const lines = [this.text.met];
    if (choice) lines.push(this.text.choice[choice]);
    for (const mark of state.marks ?? []) {
      const line = this.text.marks?.[mark];
      if (line) lines.push(line);
    }
    if (stage >= 2) lines.push(this.text.firstVictory);
    if (stage >= 3) lines.push(this.text.boss);
    return lines;
  }
}
