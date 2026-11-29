import type { PolicyResult } from './SimRunner';

/** 결과를 보고 짚어 주는 한 마디. level은 눈여겨볼 정도다. */
export interface Observation {
  readonly level: 'info' | 'warn';
  readonly text: string;
}

const pct = (ratio: number) => `${Math.round(ratio * 100)}%`;

/**
 * 플레이 방식별 결과를 사람이 읽는 말로 짚는다. 수치를 고치라고 정하지는 않고, 눈에 띄는 점만 알려 준다.
 * 기준값은 짐작으로 정한 것이라 나중에 목표가 정해지면 바꾼다.
 */
export function observe(results: readonly PolicyResult[]): Observation[] {
  const by = new Map(results.map((result) => [result.policy, result.summary]));
  const notes: Observation[] = [];

  const guard = by.get('guard');
  if (guard && guard.rates.defeat + guard.rates.unreached < 0.05) {
    notes.push({
      level: 'warn',
      text: '방어만 해도 거의 지지 않습니다. 버티기만 하는 꼼수가 통하는 상태입니다(적 공격력이 방어·배리어 회복을 못 넘음).',
    });
  }

  const attack = by.get('attack');
  if (attack && attack.rates.victory >= 0.9) {
    notes.push({
      level: 'warn',
      text: `기본 공격만 눌러도 ${pct(attack.rates.victory)} 이깁니다. 관통·파쇄·수복을 고민할 이유가 약합니다.`,
    });
  }

  const tactician = by.get('tactician');
  if (tactician && tactician.rates.victory > 0) {
    notes.push({
      level: 'info',
      text: `익숙한 플레이(상황 판단)는 평균 명령 ${tactician.partyTurns.toFixed(1)}번, 게임 속 ${tactician.winSeconds.toFixed(0)}초 만에 이기고, 이긴 뒤 생명력이 ${pct(tactician.winHpLeft)} 남습니다.`,
    });
    if (tactician.knockouts < 0.05 && tactician.winHpLeft > 0.9) {
      notes.push({
        level: 'warn',
        text: '익숙한 플레이에게는 위기가 거의 없습니다(아무도 쓰러지지 않고 생명력 90% 넘게 남음).',
      });
    }
  }

  const random = by.get('random');
  if (random && random.rates.victory < 0.6) {
    notes.push({
      level: 'warn',
      text: `아무렇게나 눌렀을 때 승률이 ${pct(random.rates.victory)}입니다. 처음 해 보는 사람에게는 어려울 수 있습니다.`,
    });
  }

  for (const result of results) {
    if (result.summary.rates.timeout > 0.2 && result.policy !== 'guard') {
      notes.push({
        level: 'warn',
        text: `'${result.label}' 방식은 ${pct(result.summary.rates.timeout)}가 시간 제한 안에 끝나지 않았습니다. 적이 너무 단단할 수 있습니다.`,
      });
    }
  }
  return notes;
}
