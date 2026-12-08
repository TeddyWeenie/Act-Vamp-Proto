import type { Battle } from '../../battle/Battle';
import type { Enemy } from '../../battle/Enemy';
import type { CommandId } from '../../battle/commands';
import type { BattleEvent } from '../../battle/events';
import type { EncounterSpec } from '../../data/encounters';
import type { Campaign, CampaignState } from '../../story/Campaign';
import type { ClearanceMap, ScreenProjector, SightMap } from '../capabilities';
import {
  diagonalSpacingFor,
  findClearFormation,
  type FormationPlan,
  type FormationShape,
} from '../logic/formation';
import { screenUp, type Vec2 } from '../logic/view';
import type { StoryScene } from '../story/scene';
import type { BattleOrders, BattleScreen, FloatKind, Standing } from '../story/screens';
import type { Arena } from './Arena';
import { AllyActor, FoeActor, type BattleActor, type Performer } from './BattleActor';
import type { Beat, Hold } from './beats';
import type { ImpactFeedback } from './Impact';

/** 전투에 나서는 몸들. 순서는 일행과 적 목록의 순서와 같다. */
export interface BattleCast {
  readonly allies: readonly Performer[];
  readonly foes: readonly Performer[];
}

export interface BattleSetup {
  readonly campaign: Campaign;
  readonly encounter: EncounterSpec;
  readonly cast: BattleCast;
  readonly ground: ClearanceMap;
  /** 대형을 나무나 건물에 가리지 않는 곳에 세우려고 살피는 것. */
  readonly sight: SightMap;
  readonly shape: FormationShape;
  /** 카메라를 수직축으로 돌린 각(라디안). 대형을 화면 기준(아군 왼쪽, 적 오른쪽)으로 세울 때 쓴다. 없으면 0. */
  readonly azimuth?: number;
  readonly arena: Arena;
  /** 맞는 순간의 손맛(이펙트, 히트 스톱, 넉백, 화면 흔들림)을 맡는 것. */
  readonly impact: ImpactFeedback;
  readonly screen: BattleScreen;
  readonly projector: ScreenProjector;
  /** 전투가 시작될 때 띄우는 한 줄. */
  readonly opening: string;
}

/** 대형의 자리가 비었는지 볼 때 쓰는 발밑 반지름. 몸 너비보다 넉넉하게 잡아 벽이나 소품에 붙어 서지 않게 한다.
 * 그림은 발밑보다 위로 길어서, 뒤에 있는 울타리·통과 1.0만 떨어져도 화면에서는 몸이 걸쳐 보인다. */
const CLEARANCE = 1.4;
/** 몸 뒤(화면 위쪽)로 비어 있어야 하는 거리와 그 자리의 반지름. 머리 높이쯤까지 그림이 덮는 땅이다. */
const BEHIND_REACH = 1.4;
const BEHIND_RADIUS = 0.9;
/** 대형을 세울 자리를 찾는 거리. 만난 자리에서 이보다 멀리 가지 않는다. */
const SEARCH_RADIUS = 12;
/** 자리로 걸어가는 데 주는 시간(초). 넘기면 자리로 바로 옮긴다. */
const GATHER_LIMIT = 2.6;
/** 맞은 뒤 다음 일까지의 시간(초). 여럿을 한꺼번에 맞힐 때는 마지막 대상 앞까지 짧게 끊는다. */
const IMPACT_SECONDS = 0.42;
const CHAIN_SECONDS = 0.14;
const SUPPORT_SECONDS = 0.4;
const ENDING_SECONDS = 1.0;
/** 달려가기나 탄이 날아가기를 이보다 오래 기다리지 않는다. 길이 막혀도 전투가 멈추지 않게 한다. */
const HOLD_LIMIT = 2;

type Phase = 'gather' | 'fight' | 'over';
type HitEvent = Extract<BattleEvent, { type: 'hit' }>;

/**
 * 걷던 자리에서 벌어지는 전투 한 판의 장면.
 * 만난 자리 가까이의 빈 곳에 대형을 잡아 모두를 걸어가게 하고, 규칙(Battle)이 내놓는 일들을 차례로 연출한다.
 * 규칙은 Battle이, 화면 표시는 BattleScreen이, 싸움터 꾸미기는 Arena가 맡고, 이 클래스는 그 셋의 박자만 맞춘다.
 */
export class BattleScene implements StoryScene, BattleOrders {
  private phase: Phase = 'gather';
  private battle!: Battle;
  private snapshot!: CampaignState;
  private plan!: FormationPlan;
  private allies: AllyActor[] = [];
  private foes: FoeActor[] = [];
  private readonly actors = new Map<string, BattleActor>();
  private readonly beats: Beat[] = [];
  private wait = 0;
  private hold: Hold | null = null;
  private holdTime = 0;
  private timer = 0;
  private won = false;

  constructor(
    private readonly setup: BattleSetup,
    private readonly after: (won: boolean) => StoryScene | null = () => null,
  ) {}

  get finished(): boolean {
    return this.phase === 'over';
  }

  begin(): void {
    const { campaign, encounter, cast, ground, sight, shape, arena, screen, opening } = this.setup;
    this.snapshot = campaign.save();
    this.battle = campaign.engage(encounter);
    this.allies = this.battle.party.map((member, i) => {
      const { body, lead, style, skills } = cast.allies[i]!;
      return new AllyActor(member, body, lead, style, ground, skills);
    });
    this.foes = this.battle.enemies.map((enemy, i) => {
      const { body, lead, style, skills } = cast.foes[i]!;
      return new FoeActor(enemy, body, lead, style, ground, skills);
    });
    for (const actor of [...this.allies, ...this.foes]) {
      this.actors.set(actor.combatant.id, actor);
      actor.refresh();
    }

    // 대형 자리가 가리는지는 가장 큰 사람(보스)의 키로 본다.
    const tallest = Math.max(...[...this.actors.values()].map((actor) => actor.height));
    // 대각선 대형에서는 큰 적(보스)끼리 화면에서 포개지지 않게 적 줄 간격을 그림 너비에 맞춰 넓힌다.
    // 그림은 발밑에서 화면 위(카메라 반대쪽)로 길게 서므로, 바로 뒤의 울타리·통도 몸을 가로질러 보인다. 뒤쪽도 비었는지 본다.
    const behind = screenUp(this.setup.azimuth ?? 0);
    const foeBodies = this.foes.map((actor) => ({ radius: actor.halfWidth, height: actor.height }));
    const lined: FormationShape =
      shape.axis === 'diagonal'
        ? { ...shape, enemySpacing: Math.max(shape.spacing, diagonalSpacingFor(foeBodies)) }
        : shape;
    this.plan = findClearFormation(
      this.meetingPoint(),
      this.allies.length,
      this.foes.length,
      (point) =>
        ground.isClear(point, CLEARANCE) &&
        ground.isClear(
          { x: point.x + behind.x * BEHIND_REACH, z: point.z + behind.z * BEHIND_REACH },
          BEHIND_RADIUS,
        ),
      lined,
      SEARCH_RADIUS,
      (point) => sight.isInSight(point, tallest),
      this.setup.azimuth ?? 0,
      this.encounterDirection(),
    );
    this.allies.forEach((actor, i) => actor.moveTo(this.plan.party[i]!));
    this.foes.forEach((actor, i) => actor.moveTo(this.plan.enemies[i]!));

    arena.open(this.plan);
    screen.open(this.battle, campaign.supplies, this);
    screen.say(opening);
  }

  update(dt: number): void {
    if (this.phase === 'gather') this.gather(dt);
    else if (this.phase === 'fight') this.fight(dt);
    if (this.phase === 'over') return;
    this.setup.screen.arrange(this.standings());
    this.setup.screen.refresh();
  }

  next(): StoryScene | null {
    return this.after(this.won);
  }

  command(id: CommandId): void {
    const actor = this.battle.active;
    if (this.phase !== 'fight' || !actor || this.busy) return;
    const result = this.battle.act(id);
    if (!result.ok) {
      this.setup.screen.say(result.reason);
      return;
    }
    this.setup.screen.offer(null);
    this.setup.screen.say(`${actor.name} · ${result.command.name}`);
    this.present(result.events, id);
  }

  aim(enemy: Enemy): void {
    this.battle.aim(enemy);
  }

  /** 연출이 아직 남아 있는지. */
  private get busy(): boolean {
    return this.beats.length > 0 || this.wait > 0 || this.hold !== null;
  }

  /** 만난 방향: 주인공에서 적 무리 가운데 쪽. 대각선 대형은 이 방향에 가장 가까운 대각선으로 선다. */
  private encounterDirection(): Vec2 {
    const hero = this.allies[0]!.position;
    const foes = this.foes.map((foe) => foe.position);
    const fx = foes.reduce((sum, p) => sum + p.x, 0) / foes.length;
    const fz = foes.reduce((sum, p) => sum + p.z, 0) / foes.length;
    return { x: fx - hero.x, z: fz - hero.z };
  }

  /** 주인공과 적 무리의 가운데. 여기서 가장 가까운 빈자리에 대형을 잡는다. */
  private meetingPoint(): Vec2 {
    const hero = this.allies[0]!.position;
    const foes = this.foes.map((foe) => foe.position);
    const fx = foes.reduce((sum, p) => sum + p.x, 0) / foes.length;
    const fz = foes.reduce((sum, p) => sum + p.z, 0) / foes.length;
    return { x: (hero.x + fx) / 2, z: (hero.z + fz) / 2 };
  }

  private gather(dt: number): void {
    this.timer += dt;
    const everyone = [...this.allies, ...this.foes];
    if (this.timer < GATHER_LIMIT && !everyone.every((actor) => actor.settled)) return;
    const toFoes = this.plan.partyFacing;
    for (const ally of this.allies) ally.takePlace(toFoes);
    for (const foe of this.foes) foe.takePlace({ x: -toFoes.x, z: -toFoes.z });
    this.phase = 'fight';
  }

  private fight(dt: number): void {
    if (this.hold) {
      this.holdTime += dt;
      if (!this.hold.done && this.holdTime < HOLD_LIMIT) return;
      this.hold = null;
    }
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    const beat = this.beats.shift();
    if (beat) {
      const pause = beat();
      if (typeof pause === 'number') this.wait = pause;
      else {
        this.hold = pause;
        this.holdTime = 0;
      }
      return;
    }
    if (this.battle.phase !== 'running') {
      this.conclude();
      return;
    }
    // 명령을 기다리는 동안에는 규칙 쪽에서 시간이 멈춰 있다.
    this.present(this.battle.tick(dt));
  }

  /** 규칙이 내놓은 일들을 연출 토막으로 바꿔 줄 세운다. 한 사람이 잇달아 때린 일들은 공격 한 번으로 묶는다. */
  private present(events: readonly BattleEvent[], command: CommandId | null = null): void {
    const { screen } = this.setup;
    for (let i = 0; i < events.length; i++) {
      const event = events[i]!;
      switch (event.type) {
        case 'ready':
          this.beats.push(() => {
            screen.offer(this.battle.active);
            return 0;
          });
          break;
        case 'hit': {
          const hits: HitEvent[] = [event];
          for (
            let next = events[i + 1];
            next?.type === 'hit' && next.actor === event.actor;
            next = events[i + 1]
          ) {
            hits.push(next);
            i++;
          }
          this.strike(hits, command);
          break;
        }
        case 'heal': {
          const target = this.actors.get(event.target);
          this.beats.push(() => {
            if (target) {
              target.refresh();
              this.float(target, event.text, 'heal');
              this.setup.impact.restore(target, event.mend);
            }
            return SUPPORT_SECONDS;
          });
          break;
        }
        case 'victory':
        case 'defeat': {
          const text = event.type === 'victory' ? '승리!' : '일행이 쓰러졌다…';
          this.beats.push(() => {
            screen.offer(null);
            screen.say(text);
            return ENDING_SECONDS;
          });
          break;
        }
      }
    }
  }

  /**
   * 공격 한 번: 공격하는 방식대로 다가가거나 쏘고(windUp), 대상마다 맞는 순간을 보여 준 뒤, 제자리로 돌아온다(followThrough).
   * 쓰러진 모습은 맞는 순간의 넉백과 번쩍임을 다 보여 준 다음에 맞춘다.
   */
  private strike(hits: readonly HitEvent[], command: CommandId | null): void {
    const attacker = this.actors.get(hits[0]!.actor);
    const targets = hits.map((hit) => this.actors.get(hit.target));
    if (attacker) {
      if (attacker instanceof FoeActor) {
        this.beats.push(() => {
          this.setup.screen.say(`${attacker.combatant.name}의 공격`);
          return 0;
        });
      }
      const aimed = [...new Set(targets.filter((target): target is BattleActor => target !== undefined))];
      this.beats.push(...attacker.styleFor(command).windUp(attacker, aimed));
    }
    hits.forEach((hit, n) => {
      const target = targets[n];
      const last = n === hits.length - 1;
      this.beats.push(() => {
        if (target) this.land(target, hit, attacker);
        return last ? IMPACT_SECONDS : CHAIN_SECONDS;
      });
    });
    // 쓰러진 적은 넉백과 번쩍임을 다 보여 준 뒤, 때린 쪽이 돌아가는 동안 찢어져 흩어진다.
    const felled = [...new Set(targets)].filter((target): target is FoeActor => target instanceof FoeActor);
    this.beats.push(() => {
      for (const foe of felled) if (!foe.combatant.alive) this.setup.impact.dissolve(foe);
      return 0;
    });
    if (attacker) this.beats.push(...attacker.styleFor(command).followThrough(attacker));
    this.beats.push(() => {
      for (const target of targets) target?.refresh();
      return 0;
    });
  }

  /** 맞는 순간: 손맛 연출을 맡기고, 숫자를 띄운다. */
  private land(target: BattleActor, hit: HitEvent, attacker: BattleActor | undefined): void {
    const felled = !target.combatant.alive;
    // 때린 이가 없으면 화면 왼쪽(아군 쪽)에서 맞은 것으로 친다.
    const toFoes = this.plan.partyFacing;
    const from = attacker?.position ?? { x: target.position.x - toFoes.x, z: target.position.z - toFoes.z };
    this.setup.impact.land(target, { hp: hit.hp, bp: hit.bp, broken: hit.broken, felled }, from);
    if (hit.hp > 0) this.float(target, `-${hit.hp}`, 'damage');
    if (hit.bp > 0) this.float(target, `배리어 -${hit.bp}`, 'barrier', 0.05);
    if (hit.broken) this.float(target, '배리어 파괴!', 'note', 0.1);
    if (hit.hp === 0 && hit.bp === 0) this.float(target, '막음', 'note');
  }

  /** 모두가 지금 화면의 어디에 서 있는지. 화면이 이름표와 명령 메뉴를 그 곁에 붙인다. */
  private standings(): Standing[] {
    const { projector } = this.setup;
    return [...this.actors.values()].map((actor) => ({
      who: actor.combatant,
      feet: projector.toScreen(actor.feet),
      head: projector.toScreen(actor.overhead),
    }));
  }

  private float(actor: BattleActor, text: string, kind: FloatKind, drop = 0): void {
    const at = this.setup.projector.toScreen(actor.overhead);
    this.setup.screen.float(text, kind, { x: at.x, y: at.y + drop });
  }

  /** 전투를 마무리한다. 이기면 보상을 받고, 지면 전투 전 상태로 되돌린다. */
  private conclude(): void {
    const { campaign, encounter, arena, screen } = this.setup;
    this.won = this.battle.phase === 'victory';
    if (this.won) campaign.claim(this.battle, encounter);
    else campaign.load(this.snapshot);
    for (const actor of this.actors.values()) {
      actor.refresh();
      actor.dismiss();
    }
    screen.close();
    arena.close();
    this.phase = 'over';
  }
}
