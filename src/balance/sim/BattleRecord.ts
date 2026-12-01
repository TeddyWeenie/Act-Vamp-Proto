import type { Battle } from '../../battle/Battle';
import type { CommandId } from '../../battle/commands';
import type { BattleEvent } from '../../battle/events';

/** 한 판이 어떻게 끝났는지. unreached는 앞 전투를 끝내 이기지 못해 이 전투까지 가지 못한 것이다. */
export type Outcome = 'victory' | 'defeat' | 'timeout' | 'unreached';

/** 전투 기록 한 줄(한 판 자세히 보기에 쓴다). */
export interface LogLine {
  readonly time: number;
  readonly text: string;
  readonly side: 'party' | 'enemy' | 'system';
}

/** 한 판의 결과. */
export interface BattleRecord {
  readonly outcome: Outcome;
  /** 전투 시간(게임 속 초). 명령을 고르느라 멈춘 시간은 들어가지 않는다. */
  readonly seconds: number;
  readonly partyTurns: number;
  readonly enemyTurns: number;
  /** 아군이 쓰러진 횟수(되살아났다 다시 쓰러지면 또 센다). */
  readonly knockouts: number;
  readonly potionsUsed: number;
  readonly barrierBreaks: number;
  /** 끝났을 때 아군 생명력의 합 / 최대 생명력의 합. */
  readonly partyHpLeft: number;
  /** 누가 준 피해(생명력 + 배리어). */
  readonly dealt: Readonly<Record<string, number>>;
  /** 누가 받은 피해(생명력 + 배리어). */
  readonly taken: Readonly<Record<string, number>>;
  /** 아군마다 어떤 명령을 몇 번 썼는지. */
  readonly commands: Readonly<Record<string, Partial<Record<CommandId, number>>>>;
  readonly log: readonly LogLine[];
}

/**
 * 전투 한 판을 지켜보며 결과를 모은다. 전투가 내놓는 일(BattleEvent)만 보고 세므로 전투 규칙은 모른다.
 * 기록(log)은 한 판 자세히 볼 때만 남긴다(여러 판을 돌릴 때는 아낀다).
 */
export class BattleRecorder {
  private partyTurns = 0;
  private enemyTurns = 0;
  private knockouts = 0;
  private potionsUsed = 0;
  private barrierBreaks = 0;
  private readonly dealt: Record<string, number> = {};
  private readonly taken: Record<string, number> = {};
  private readonly commands: Record<string, Partial<Record<CommandId, number>>> = {};
  private readonly log: LogLine[] = [];
  private readonly names = new Map<string, string>();
  private readonly partyIds = new Set<string>();
  private wasAlive: boolean[];

  constructor(
    private readonly battle: Battle,
    private readonly keepLog: boolean,
  ) {
    for (const member of battle.party) {
      this.names.set(member.id, member.name);
      this.partyIds.add(member.id);
      this.dealt[member.id] = 0;
      this.taken[member.id] = 0;
      this.commands[member.id] = {};
    }
    for (const enemy of battle.enemies) {
      this.names.set(enemy.id, enemy.name);
      this.dealt[enemy.id] = 0;
      this.taken[enemy.id] = 0;
    }
    this.wasAlive = battle.party.map((member) => member.alive);
  }

  /** 아군이 명령을 실행했다. */
  command(actorId: string, id: CommandId, name: string, events: readonly BattleEvent[]): void {
    this.partyTurns += 1;
    const counts = this.commands[actorId]!;
    counts[id] = (counts[id] ?? 0) + 1;
    if (id === 'potion') this.potionsUsed += 1;
    if (this.keepLog) {
      const hits = events.filter((event) => event.type === 'hit');
      const heals = events.filter((event) => event.type === 'heal');
      const detail = [
        ...hits.map((hit) => `${this.names.get(hit.target)} ${this.damageText(hit)}`),
        ...heals.map((heal) => `${this.names.get(heal.target)} ${heal.text}`),
      ].join(', ');
      this.write('party', `${this.names.get(actorId)} · ${name}${detail ? ` → ${detail}` : ''}`);
    }
    this.absorb(events, false);
  }

  /** 시간이 흐르며 일어난 일(적의 공격 등). */
  time(events: readonly BattleEvent[]): void {
    this.absorb(events, true);
  }

  finish(outcome: Outcome): BattleRecord {
    const party = this.battle.party;
    if (this.keepLog) {
      const label = { victory: '승리', defeat: '패배', timeout: '시간 초과', unreached: '도달 못 함' }[
        outcome
      ];
      this.write('system', `전투 끝: ${label}`);
    }
    return {
      outcome,
      seconds: this.battle.clock,
      partyTurns: this.partyTurns,
      enemyTurns: this.enemyTurns,
      knockouts: this.knockouts,
      potionsUsed: this.potionsUsed,
      barrierBreaks: this.barrierBreaks,
      partyHpLeft: party.reduce((sum, m) => sum + m.hp, 0) / party.reduce((sum, m) => sum + m.maxHp, 0),
      dealt: this.dealt,
      taken: this.taken,
      commands: this.commands,
      log: this.log,
    };
  }

  private absorb(events: readonly BattleEvent[], fromTime: boolean): void {
    for (const event of events) {
      if (event.type !== 'hit') continue;
      const amount = event.hp + event.bp;
      this.dealt[event.actor] = (this.dealt[event.actor] ?? 0) + amount;
      this.taken[event.target] = (this.taken[event.target] ?? 0) + amount;
      if (event.broken) this.barrierBreaks += 1;
      if (fromTime && !this.partyIds.has(event.actor)) {
        this.enemyTurns += 1;
        if (this.keepLog) {
          this.write(
            'enemy',
            `${this.names.get(event.actor)} 공격 → ${this.names.get(event.target)} ${this.damageText(event)}`,
          );
        }
      }
    }
    this.battle.party.forEach((member, i) => {
      if (this.wasAlive[i] && !member.alive) {
        this.knockouts += 1;
        if (this.keepLog) this.write('system', `${member.name} 쓰러짐`);
      }
      this.wasAlive[i] = member.alive;
    });
  }

  private damageText(hit: Extract<BattleEvent, { type: 'hit' }>): string {
    const parts: string[] = [];
    if (hit.bp) parts.push(`BP -${hit.bp}`);
    if (hit.hp) parts.push(`HP -${hit.hp}`);
    if (hit.broken) parts.push('배리어 파괴');
    return parts.join(' ') || '피해 없음';
  }

  private write(side: LogLine['side'], text: string): void {
    this.log.push({ time: this.battle.clock, text, side });
  }
}
