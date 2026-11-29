import { DEFAULT_BALANCE, type BattleRules } from '../balance/BalanceSheet';
import type { Combatant } from './Combatant';
import type { Enemy } from './Enemy';
import type { PartyMember } from './PartyMember';
import type { Supplies } from './Supplies';
import type { Command, CommandId } from './commands';
import type { BattleEvent } from './events';

export type BattlePhase = 'running' | 'victory' | 'defeat';

export type ActResult =
  | { readonly ok: false; readonly reason: string }
  | { readonly ok: true; readonly command: Command; readonly events: readonly BattleEvent[] };

/**
 * 액티브 턴 전투 한 판의 진행. 시간이 흐르면 민첩에 따라 행동 게이지가 차고,
 * 아군의 게이지가 다 차면 명령을 고를 때까지 시간이 멈춘다. 적은 게이지가 차는 대로 바로 공격한다.
 * 누가 어떤 기술을 가졌는지는 모르고, 차례가 온 아군이 가진 명령을 실행할 뿐이다.
 * 게이지가 차는 빠르기와 시작 게이지는 수치 표(BattleRules)에서 받는다.
 */
export class Battle {
  private clockValue = 0;
  private activeIndex: number | null = null;
  private targetIndex = 0;
  private phaseValue: BattlePhase = 'running';

  constructor(
    readonly party: readonly PartyMember[],
    readonly enemies: readonly Enemy[],
    private readonly supplies: Supplies,
    private readonly rules: BattleRules = DEFAULT_BALANCE.rules.battle,
  ) {
    party.forEach((member, i) => member.enterBattle(rules.partyStartAp - i * rules.partyStartStep));
  }

  get phase(): BattlePhase {
    return this.phaseValue;
  }

  get clock(): number {
    return this.clockValue;
  }

  /** 명령을 기다리는 아군. 없으면 시간이 흐르는 중이다. */
  get active(): PartyMember | null {
    return this.activeIndex === null ? null : this.party[this.activeIndex]!;
  }

  /** 지금 겨누고 있는 적. 쓰러졌으면 살아 있는 다른 적이다. */
  get target(): Enemy | null {
    const chosen = this.enemies[this.targetIndex];
    if (chosen?.alive) return chosen;
    return this.enemies.find((enemy) => enemy.alive) ?? null;
  }

  /** 겨눌 적을 바꾼다. 쓰러진 적은 고를 수 없다. */
  aim(enemy: Enemy): boolean {
    const index = this.enemies.indexOf(enemy);
    if (index < 0 || !enemy.alive) return false;
    this.targetIndex = index;
    return true;
  }

  /** 행동 게이지가 얼마나 찼는지(0~1). 1이면 행동할 차례다. */
  readiness(who: Combatant): number {
    return Math.min(1, Math.max(0, who.ap / this.rules.gaugeFull));
  }

  /**
   * 앞으로 행동할 순서를 count번째까지 내다본다. 명령을 기다리는 아군이 있으면 맨 앞이다.
   * 지금의 게이지와 민첩만으로 셈한 예상이라, 배리어가 깨지거나 게이지가 밀리면 달라진다.
   */
  upcoming(count: number): Combatant[] {
    const { gaugeRate, gaugeFull } = this.rules;
    const waits = [...this.party, ...this.enemies]
      .filter((who) => who.alive && who.speed > 0)
      .map((who) => {
        const pace = who.speed * gaugeRate;
        return { who, wait: Math.max(0, gaugeFull - who.ap) / pace, turn: gaugeFull / pace };
      });
    const order: Combatant[] = [];
    while (order.length < count && waits.length > 0) {
      // 같은 때에 차면 아군이, 그 안에서는 앞사람이 먼저다(tick이 살피는 순서와 같다).
      const next = waits.reduce((soonest, entry) => (entry.wait < soonest.wait ? entry : soonest));
      order.push(next.who);
      next.wait += next.turn;
    }
    return order;
  }

  /** 시간을 dt초 흘린다. 명령을 기다리는 동안에는 아무 일도 일어나지 않는다. */
  tick(dt: number): BattleEvent[] {
    if (this.phaseValue !== 'running' || this.activeIndex !== null) return [];
    const { gaugeRate, gaugeFull, barrierRegen } = this.rules;
    const events: BattleEvent[] = [];
    this.clockValue += dt;

    for (const member of this.party) {
      if (!member.alive) continue;
      member.charge(member.speed * dt * gaugeRate, gaugeFull);
      member.shield(dt * barrierRegen);
    }
    const ready = this.party.findIndex((member) => member.alive && member.ap >= gaugeFull);
    if (ready >= 0) {
      this.activeIndex = ready;
      return [{ type: 'ready', actor: this.party[ready]!.id }];
    }

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.charge(enemy.spd * dt * gaugeRate);
      if (enemy.ap < gaugeFull) continue;
      enemy.spendTurn();
      const standing = this.party.filter((member) => member.alive);
      if (!standing.length) break;
      const victim = this.pickVictim(enemy, standing);
      const result = victim.takeDamage(enemy.atk - victim.def);
      events.push({ type: 'hit', actor: enemy.id, target: victim.id, ...result });
    }

    if (this.party.every((member) => !member.alive)) {
      this.phaseValue = 'defeat';
      events.push({ type: 'defeat' });
    }
    return events;
  }

  /** 차례가 온 아군에게 명령을 내린다. 쓸 수 없는 명령이면 차례와 자원을 쓰지 않는다. */
  act(id: CommandId): ActResult {
    const actor = this.active;
    if (this.phaseValue !== 'running' || !actor) {
      return { ok: false, reason: '행동 게이지가 찬 동료를 기다려 주세요.' };
    }
    const command = actor.commands.find((candidate) => candidate.id === id);
    if (!command) return { ok: false, reason: '알 수 없는 행동입니다.' };
    if (actor.mp < command.cost) return { ok: false, reason: '마력이 부족합니다.' };
    const blocked = command.blockedReason({ supplies: this.supplies });
    if (blocked) return { ok: false, reason: blocked };
    const target = this.target;
    if (!target) return { ok: false, reason: '공격할 적이 없습니다.' };

    const events: BattleEvent[] = [];
    actor.spendMp(command.cost);
    command.perform({
      actor,
      party: this.party,
      enemies: this.enemies,
      target,
      supplies: this.supplies,
      events,
    });
    actor.spendTurn();
    this.activeIndex = null;

    if (this.enemies.every((enemy) => !enemy.alive)) {
      this.phaseValue = 'victory';
      events.push({ type: 'victory' });
    }
    return { ok: true, command, events };
  }

  /** 적이 때릴 아군을 고른다. 전투 시각과 공격력으로 정해져서 같은 상황에서는 늘 같은 대상을 고른다. */
  private pickVictim(enemy: Enemy, standing: readonly PartyMember[]): PartyMember {
    return standing[Math.floor(this.clockValue * 7 + enemy.atk) % standing.length]!;
  }
}
