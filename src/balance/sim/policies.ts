import type { Enemy } from '../../battle/Enemy';
import type { PartyMember } from '../../battle/PartyMember';
import { BarrierBreak, Mend, RallyBarrier, type Command, type CommandId } from '../../battle/commands';
import type { SeededRandom } from './Random';

/** 차례가 온 아군이 무엇을 할지 고를 때 볼 수 있는 것. */
export interface PolicyView {
  readonly actor: PartyMember;
  readonly party: readonly PartyMember[];
  /** 살아 있는 적만. */
  readonly enemies: readonly Enemy[];
  readonly potions: number;
}

export interface PolicyChoice {
  readonly command: CommandId;
  /** 겨눌 적. 없으면 지금 겨누던 적. */
  readonly target?: Enemy;
}

/**
 * 시뮬레이터에서 플레이어 대신 명령을 고르는 방식. 플레이어마다 노는 법이 달라서 여러 방식으로 돌려 본다.
 * 새 방식은 이 약속을 구현한 클래스를 더하고 PARTY_POLICIES에 넣는다.
 */
export interface PartyPolicy {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  decide(view: PolicyView): PolicyChoice;
}

function usable(view: PolicyView, command: Command): boolean {
  if (view.actor.mp < command.cost) return false;
  if (command.id === 'potion' && view.potions < 1) return false;
  return true;
}

function commandOf(actor: PartyMember, id: CommandId): Command | undefined {
  return actor.commands.find((command) => command.id === id);
}

/** 가장 쓰러뜨리기 쉬운 적: 생명력과 배리어를 합친 값이 가장 작은 적. */
function weakest(enemies: readonly Enemy[]): Enemy {
  return enemies.reduce((best, enemy) => (enemy.hp + enemy.bp < best.hp + best.bp ? enemy : best));
}

/** 기본 공격만 누른다. 기술이 얼마나 도움이 되는지 견주는 바닥선. */
export class AttackOnlyPolicy implements PartyPolicy {
  readonly id = 'attack';
  readonly label = '기본 공격만';
  readonly description = '모두 기본 공격만 누릅니다. 기술 없이도 이길 수 있는지 보는 바닥선.';

  decide(view: PolicyView): PolicyChoice {
    return { command: 'attack', target: weakest(view.enemies) };
  }
}

/** 마력이 있으면 고유 기술(2번), 없으면 기본 공격. 생각 없이 센 버튼만 누르는 플레이. */
export class SkillSpamPolicy implements PartyPolicy {
  readonly id = 'skill';
  readonly label = '고유 기술 연타';
  readonly description = '마력이 있으면 늘 2번 고유 기술, 없으면 기본 공격. 회복은 하지 않습니다.';

  decide(view: PolicyView): PolicyChoice {
    const skill = commandOf(view.actor, 'skill');
    const id: CommandId = skill && usable(view, skill) ? 'skill' : 'attack';
    return { command: id, target: weakest(view.enemies) };
  }
}

/** 방어만 한다. 지지 않고 버티기만 하는 꼼수가 통하는지 본다. */
export class GuardOnlyPolicy implements PartyPolicy {
  readonly id = 'guard';
  readonly label = '방어만';
  readonly description = '모두 방어만 합니다. 버티기만 해도 지지 않는다면 적이 너무 약한 것입니다.';

  decide(): PolicyChoice {
    return { command: 'guard' };
  }
}

/**
 * 상황을 보고 고르는 플레이: 쓰러지거나 위급한 동료부터 살리고, 배리어가 바닥이면 채우고,
 * 그다음 기술의 성격에 맞게(관통은 배리어가 있는 적, 파쇄는 배리어가 많은 적, 전체 공격은 적이 둘 이상일 때) 쓴다.
 */
export class TacticianPolicy implements PartyPolicy {
  readonly id = 'tactician';
  readonly label = '상황 판단';
  readonly description =
    '위급한 동료 회복 → 배리어 보충 → 기술 성격에 맞는 공격 순으로 고르는, 익숙한 플레이어.';

  constructor(
    private readonly dangerRatio = 0.35,
    private readonly lowBarrierRatio = 0.25,
  ) {}

  decide(view: PolicyView): PolicyChoice {
    const { actor, party, enemies } = view;
    const support = commandOf(actor, 'support');
    const skill = commandOf(actor, 'skill');
    const downed = party.some((member) => !member.alive);
    const danger = party.some((member) => member.alive && member.hp / member.maxHp < this.dangerRatio);

    if (downed || danger) {
      if (support instanceof Mend && usable(view, support)) return { command: 'support' };
      if (view.potions > 0) return { command: 'potion' };
    }

    const standing = party.filter((member) => member.alive);
    const barrier =
      standing.reduce((sum, m) => sum + m.bp, 0) / standing.reduce((sum, m) => sum + m.maxBp, 0);
    if (support instanceof RallyBarrier && barrier < this.lowBarrierRatio && usable(view, support)) {
      return { command: 'support' };
    }

    if (skill && usable(view, skill)) {
      if (skill.aim === 'enemies') {
        if (enemies.length >= 2) return { command: 'skill' };
      } else if (skill instanceof BarrierBreak) {
        const shielded = enemies.filter((enemy) => enemy.bp > 0);
        if (shielded.length) {
          return { command: 'skill', target: shielded.reduce((a, b) => (b.bp > a.bp ? b : a)) };
        }
      } else {
        return { command: 'skill', target: weakest(enemies) };
      }
    }
    return { command: 'attack', target: weakest(enemies) };
  }
}

/** 쓸 수 있는 명령과 대상을 아무렇게나 고른다. 서툰 플레이어의 아래쪽 끝. */
export class RandomPolicy implements PartyPolicy {
  readonly id = 'random';
  readonly label = '무작위';
  readonly description = '쓸 수 있는 명령과 대상을 아무렇게나 고릅니다. 처음 해 보는 플레이어의 아래쪽 끝.';

  constructor(private readonly random: SeededRandom) {}

  decide(view: PolicyView): PolicyChoice {
    const options = view.actor.commands.filter((command) => usable(view, command));
    const command = options.length ? this.random.pick(options).id : 'attack';
    return { command, target: this.random.pick(view.enemies) };
  }
}

/** 시뮬레이터 화면에 늘어놓는 방식들. 무작위 방식은 판마다 씨앗을 받아야 해서 만드는 함수로 둔다. */
export const PARTY_POLICIES: readonly {
  readonly id: string;
  readonly label: string;
  readonly create: (random: SeededRandom) => PartyPolicy;
}[] = [
  { id: 'tactician', label: '상황 판단', create: () => new TacticianPolicy() },
  { id: 'skill', label: '고유 기술 연타', create: () => new SkillSpamPolicy() },
  { id: 'attack', label: '기본 공격만', create: () => new AttackOnlyPolicy() },
  { id: 'random', label: '무작위', create: (random) => new RandomPolicy(random) },
  { id: 'guard', label: '방어만', create: () => new GuardOnlyPolicy() },
];
