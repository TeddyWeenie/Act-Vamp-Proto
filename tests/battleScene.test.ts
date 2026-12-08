import { Group } from 'three';
import { describe, expect, it } from 'vitest';
import type { PartyMember } from '../src/battle/PartyMember';
import type { CommandId } from '../src/battle/commands';
import { ENCOUNTERS, type EncounterSpec } from '../src/data/encounters';
import { HERO_SPECS, START_SUPPLIES } from '../src/data/party';
import type { Arena } from '../src/game/battle/Arena';
import type { BattleActor, FoeActor, Performer } from '../src/game/battle/BattleActor';
import { BattleScene } from '../src/game/battle/BattleScene';
import type { HitReport, ImpactFeedback } from '../src/game/battle/Impact';
import {
  BellSlam,
  BloodMoonThrust,
  CastStrike,
  CloseStrike,
  type StrikeStyle,
} from '../src/game/battle/StrikeStyle';
import type { BattleEffects, ScreenProjector, SpriteAnimator } from '../src/game/capabilities';
import { ScriptedController } from '../src/game/control/ScriptedController';
import { StandIn } from '../src/game/entities/StandIn';
import { CardinalFacing } from '../src/game/logic/facing';
import { DEFAULT_FORMATION, type FormationPlan, type FormationShape } from '../src/game/logic/formation';
import type { Footprint } from '../src/game/logic/movement';
import type { Vec2, Vec3 } from '../src/game/logic/view';
import type { BattleOrders, BattleScreen, Standing } from '../src/game/story/screens';
import { CollisionMap } from '../src/game/systems/CollisionMap';
import type { FigureClip } from '../src/data/sprites';
import { Campaign } from '../src/story/Campaign';

/** 그림 없이 자세만 기억하는 가짜 동작 그림. 공격은 0.3초 뒤에 끝난다. */
class FakeSprite implements SpriteAnimator<FigureClip> {
  flashes = 0;
  flash(): void {
    this.flashes++;
  }
  readonly root = new Group();
  clip: FigureClip = 'idle';
  /** 지금까지 보여 준 그림 이름. */
  readonly played = new Set<FigureClip>();
  private time = 0;
  get finished(): boolean {
    return this.clip === 'attack' && this.time >= 0.3;
  }
  play(clip: FigureClip, restart = false): void {
    this.played.add(clip);
    if (clip === this.clip && !restart) return;
    this.clip = clip;
    this.time = 0;
  }
  faceLeft(): void {}
  opacity = 1;
  setOpacity(opacity: number): void {
    this.opacity = opacity;
  }
  setPosition(x: number, z: number, height: number): void {
    this.root.position.set(x, height, z);
  }
  update(dt: number): void {
    this.time += dt;
  }
}

/** 명령 메뉴가 열리면 기억해 두는 가짜 전투 화면. */
class FakeScreen implements BattleScreen {
  offered: PartyMember | null = null;
  orders: BattleOrders | null = null;
  opened = false;
  readonly said: string[] = [];
  readonly floats: string[] = [];
  standings: readonly Standing[] = [];
  open(_battle: unknown, _supplies: unknown, orders: BattleOrders): void {
    this.opened = true;
    this.orders = orders;
  }
  offer(member: PartyMember | null): void {
    this.offered = member;
  }
  say(text: string): void {
    this.said.push(text);
  }
  float(text: string): void {
    this.floats.push(text);
  }
  arrange(standings: readonly Standing[]): void {
    this.standings = standings;
  }
  refresh(): void {}
  close(): void {
    this.opened = false;
  }
}

class FakeArena implements Arena {
  plan: FormationPlan | null = null;
  closed = false;
  open(plan: FormationPlan): void {
    this.plan = plan;
  }
  close(): void {
    this.closed = true;
  }
}

/** 맞은 순간을 기록해 두는 가짜 손맛 연출. 맞은 때 때린 사람이 어디 있었는지도 적어 둔다. */
class FakeImpact implements ImpactFeedback {
  readonly lands: { target: string; at: Vec2; report: HitReport; from: Vec2 }[] = [];
  land(target: BattleActor, report: HitReport, from: Readonly<Vec2>): void {
    const at = { x: target.position.x, z: target.position.z };
    this.lands.push({ target: target.combatant.name, at, report, from: { x: from.x, z: from.z } });
  }
  readonly restores: { target: string; kind: string }[] = [];
  restore(target: BattleActor, kind: string): void {
    this.restores.push({ target: target.combatant.name, kind });
  }
  readonly dissolves: string[] = [];
  dissolve(target: FoeActor): void {
    this.dissolves.push(target.combatant.name);
    target.fallAway();
  }
}

/** 탄을 쏘면 바로 닿는 가짜 효과. 쏜 자리와 닿을 자리를 적어 둔다. */
class FakeEffects implements BattleEffects {
  readonly launches: { from: Vec3; to: Vec3 }[] = [];
  burst(): void {}
  launch(from: Readonly<Vec3>, to: Readonly<Vec3>) {
    this.launches.push({ from: { ...from }, to: { ...to } });
    return { landed: true };
  }
  readonly moons: Vec3[] = [];
  readonly drains: { from: Vec3; to: Vec3 }[] = [];
  readonly tolls: Vec3[] = [];
  bloodMoon(at: Readonly<Vec3>): void {
    this.moons.push({ ...at });
  }
  drain(from: Readonly<Vec3>, to: Readonly<Vec3>) {
    this.drains.push({ from: { ...from }, to: { ...to } });
    return { landed: true };
  }
  toll(at: Readonly<Vec3>): void {
    this.tolls.push({ ...at });
  }
  readonly dashes: Vec3[] = [];
  dash(at: Readonly<Vec3>): void {
    this.dashes.push({ ...at });
  }
  readonly slashes: Vec3[] = [];
  slash(at: Readonly<Vec3>): void {
    this.slashes.push({ ...at });
  }
  readonly mends: string[] = [];
  mend(_at: Readonly<Vec3>, kind: string): void {
    this.mends.push(kind);
  }
  vanish(): void {}
}

/** 장면의 x를 화면 가로로, 높이를 화면 세로로 옮기는 가짜 카메라. */
const projector: ScreenProjector = {
  toScreen: (point) => ({ x: 0.5 + point.x / 40, y: 0.5 - point.y / 10 }),
};
const BOUNDS = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
const BODY = { speed: 4, radius: 0.45, height: 2.4 };
const DT = 1 / 30;

/** 일행이 버틸 수 없는 적 둘. 지는 경우를 확인할 때 쓴다. */
const HOPELESS: EncounterSpec = {
  enemies: [
    { id: 'e0', name: '시험용 거인', hp: 9999, bp: 0, atk: 400, def: 0, spd: 30, startAp: 90 },
    { id: 'e1', name: '시험용 그림자', hp: 9999, bp: 0, atk: 400, def: 0, spd: 30, startAp: 80 },
  ],
  reward: { gold: 0, shards: 0, potions: 0, xp: 0 },
  nextStage: 2,
};

interface StageOptions {
  obstacle?: Footprint;
  shape?: FormationShape;
  encounter?: EncounterSpec;
  /** 리시엔이 고유 기술을 혈월 찌르기로 연출하는지. */
  signature?: boolean;
  /** 적이 종지기의 내려치기로 때리는지. */
  slam?: boolean;
}

function stage(options: StageOptions = {}) {
  const map = new CollisionMap(BOUNDS);
  if (options.obstacle) map.add({ footprint: options.obstacle });
  const bodies: StandIn[] = [];
  const effects = new FakeEffects();
  const close = new CloseStrike();
  const far = new CastStrike(effects);
  const walkOn = (start: Vec2, style: StrikeStyle = close): Performer => {
    const lead = new ScriptedController();
    const body = new StandIn(new FakeSprite(), BODY, map, lead, start, new CardinalFacing(0));
    bodies.push(body);
    return { body, lead, style };
  };
  // 리시엔과 볼프는 근접형, 에다는 원거리형이다.
  const allies = [walkOn({ x: 0, z: 0 }), walkOn({ x: -1.5, z: 0.4 }), walkOn({ x: -2.8, z: -0.3 }, far)];
  if (options.signature) allies[0] = { ...allies[0]!, skills: { skill: new BloodMoonThrust(effects) } };
  const foeStyle = options.slam ? new BellSlam(effects) : close;
  const foes = [walkOn({ x: 4, z: 0.5 }, foeStyle), walkOn({ x: 4.6, z: -1.2 }, foeStyle)];
  const impact = new FakeImpact();
  const campaign = new Campaign(HERO_SPECS, START_SUPPLIES);
  campaign.choose('wolf');
  const screen = new FakeScreen();
  const arena = new FakeArena();
  const outcomes: boolean[] = [];
  const scene = new BattleScene(
    {
      campaign,
      encounter: options.encounter ?? ENCOUNTERS.sentinels,
      cast: { allies, foes },
      ground: map,
      sight: { isInSight: () => true },
      shape: options.shape ?? DEFAULT_FORMATION,
      arena,
      impact,
      screen,
      projector,
      opening: '조우!',
    },
    (won) => {
      outcomes.push(won);
      return null;
    },
  );
  /** 장면과 몸을 한 프레임씩 진행시킨다. 메뉴가 열리면 pick이 고른 명령을 내린다. */
  const run = (seconds: number, pick?: (member: PartyMember) => CommandId) => {
    for (let t = 0; t < seconds && !scene.finished; t += DT) {
      scene.update(DT);
      for (const body of bodies) body.update(DT);
      if (pick && screen.offered) screen.orders!.command(pick(screen.offered));
    }
  };
  return { scene, screen, arena, campaign, map, allies, foes, outcomes, run, impact, effects };
}

describe('그 자리에서 벌어지는 전투 장면', () => {
  it('만난 자리 가까이에 대형을 잡고, 모두 자기 자리에 선다', () => {
    const { scene, arena, allies, foes, run } = stage();
    scene.begin();
    run(4);
    const plan = arena.plan!;
    // 주인공(0,0)과 적 무리의 가운데에서 대형을 잡는다.
    expect(plan.centre.x).toBeCloseTo(2.15, 1);
    allies.forEach((ally, i) => {
      expect(ally.body.position.x).toBeCloseTo(plan.party[i]!.x, 1);
      expect(ally.body.position.z).toBeCloseTo(plan.party[i]!.z, 1);
    });
    foes.forEach((foe, i) => {
      expect(foe.body.position.x).toBeCloseTo(plan.enemies[i]!.x, 1);
      expect(foe.body.position.z).toBeCloseTo(plan.enemies[i]!.z, 1);
    });
    // 아군은 오른쪽(적 쪽)을, 적은 왼쪽을 본다.
    expect(allies[0]!.body.facing.left).toBe(false);
    expect(foes[0]!.body.facing.left).toBe(true);
  });

  it('건물이 있으면 그와 겹치지 않는 빈자리로 대형을 옮긴다', () => {
    // 적이 설 자리를 건물이 차지하고 있다.
    const { scene, arena, map, allies, foes, run } = stage({
      obstacle: { minX: 4.5, maxX: 8, minZ: -3, maxZ: 3 },
    });
    scene.begin();
    run(4);
    const plan = arena.plan!;
    for (const slot of [...plan.party, ...plan.enemies]) expect(map.isClear(slot, 1)).toBe(true);
    // 걸어가다 막힌 사람도 결국 자기 자리에 서 있고, 건물 안에 들어가 있지 않다.
    for (const performer of [...allies, ...foes]) {
      expect(map.isClear(performer.body.position, BODY.radius)).toBe(true);
    }
    foes.forEach((foe, i) => expect(foe.body.position.x).toBeCloseTo(plan.enemies[i]!.x, 1));
  });

  it('모두가 화면의 어디에 섰는지 알려 주어 이름표가 캐릭터 곁을 따라다니게 한다', () => {
    const { scene, screen, allies, foes, run } = stage();
    scene.begin();
    run(4);
    expect(screen.standings.map((standing) => standing.who.name)).toEqual([
      '리시엔',
      '볼프',
      '에다',
      '폭주한 파수기',
      '균열의 잔향',
    ]);
    const hero = screen.standings[0]!;
    expect(hero.feet.x).toBeCloseTo(0.5 + allies[0]!.body.position.x / 40, 6);
    // 머리는 발보다 화면 위쪽에 있다.
    expect(hero.head.y).toBeLessThan(hero.feet.y);
    // 아군은 화면 왼쪽, 적은 오른쪽에 선다.
    expect(Math.max(...screen.standings.slice(0, 3).map((standing) => standing.feet.x))).toBeLessThan(
      0.5 + foes[0]!.body.position.x / 40,
    );
  });

  it('차례가 오면 명령 메뉴를 열고, 명령을 받으면 닫는다', () => {
    const { scene, screen, run } = stage();
    scene.begin();
    run(20);
    expect(screen.offered?.name).toBe('리시엔');
    screen.orders!.command('skill');
    expect(screen.offered).toBeNull();
    expect(screen.said.at(-1)).toBe('리시엔 · 혈월 찌르기');
    run(1.5);
    expect(screen.floats.some((text) => text.startsWith('-'))).toBe(true);
  });

  it('쓸 수 없는 명령은 이유를 알려 주고 차례를 넘기지 않는다', () => {
    const { scene, screen, campaign, run } = stage();
    campaign.supplies.add({ potions: -campaign.supplies.potions });
    scene.begin();
    run(20);
    screen.orders!.command('potion');
    expect(screen.said.at(-1)).toBe('회복약이 없습니다.');
    expect(screen.offered?.name).toBe('리시엔');
  });

  it('고유 기술을 쓰면 이기고, 보상을 받고, 쓰러진 적은 사라진다', () => {
    const { scene, screen, arena, campaign, foes, outcomes, run, impact } = stage();
    scene.begin();
    run(600, () => 'skill');
    expect(scene.finished).toBe(true);
    scene.next();
    expect(outcomes).toEqual([true]);
    expect(campaign.stage).toBe(2);
    expect(campaign.supplies.gold).toBe(START_SUPPLIES.gold + ENCOUNTERS.sentinels.reward.gold);
    expect(foes.every((foe) => !foe.body.root.visible)).toBe(true);
    // 쓰러진 적은 저마다 한 번씩 찢어져 흩어진다.
    expect([...impact.dissolves].sort()).toEqual(
      foes.map((_, i) => ENCOUNTERS.sentinels.enemies[i]!.name).sort(),
    );
    expect(screen.opened).toBe(false);
    expect(arena.closed).toBe(true);
  });

  it('지면 전투 전 상태로 되돌리고 다시 싸울 수 있다', () => {
    const { scene, campaign, allies, outcomes, run } = stage({ encounter: HOPELESS });
    const before = campaign.save();
    scene.begin();
    run(120, () => 'attack');
    expect(scene.finished).toBe(true);
    scene.next();
    expect(outcomes).toEqual([false]);
    expect(campaign.save()).toEqual(before);
    // 쓰러져 누웠던 몸이 다시 일어나 있다.
    expect(allies.every((ally) => ally.body.root.rotation.z === 0)).toBe(true);
  });

  it('아군이 아래, 적이 위에 서는 대형도 같은 방식으로 잡는다', () => {
    const { scene, arena, allies, foes, run } = stage({ shape: { ...DEFAULT_FORMATION, axis: 'ranks' } });
    scene.begin();
    run(4);
    const plan = arena.plan!;
    expect(Math.min(...plan.party.map((slot) => slot.z))).toBeGreaterThan(
      Math.max(...plan.enemies.map((slot) => slot.z)),
    );
    // 아군은 화면 위쪽(뒷모습)을, 적은 아래쪽을 본다.
    expect(allies[0]!.body.facing.back).toBe(true);
    expect(foes[0]!.body.facing.back).toBe(false);
  });
  it('근접형은 대상 앞까지 달려가 때리고, 맞힌 뒤 제자리로 돌아와 다시 맞은편을 본다', () => {
    const { scene, screen, arena, allies, impact, run } = stage();
    scene.begin();
    run(20);
    expect(screen.offered?.name).toBe('리시엔');
    const home = arena.plan!.party[0]!;
    screen.orders!.command('attack');
    for (let t = 0; t < 3 && impact.lands.length === 0; t += DT) run(DT);
    const hit = impact.lands[0]!;
    // 때리는 순간 리시엔은 대상 바로 앞(몸 폭 둘과 틈 0.35)에 있고, 대형 자리에서는 멀리 떠나 있다.
    expect(Math.hypot(hit.from.x - hit.at.x, hit.from.z - hit.at.z)).toBeCloseTo(2 * BODY.radius + 0.35, 1);
    expect(hit.from.x).toBeLessThan(hit.at.x);
    expect(Math.hypot(hit.from.x - home.x, hit.from.z - home.z)).toBeGreaterThan(2);
    // 돌아와서 자기 자리에 서고, 적 쪽(오른쪽)을 본다.
    run(2.5);
    expect(allies[0]!.body.position.x).toBeCloseTo(home.x, 1);
    expect(allies[0]!.body.position.z).toBeCloseTo(home.z, 1);
    expect(allies[0]!.body.facing.left).toBe(false);
  });

  it('달려들고 돌아올 때는 걷기가 아니라 달리기 그림을 쓴다', () => {
    const { scene, screen, allies, impact, run } = stage();
    scene.begin();
    run(20);
    const sprite = (allies[0]!.body as unknown as { sprite: FakeSprite }).sprite;
    sprite.played.clear();
    screen.orders!.command('attack');
    for (let t = 0; t < 3 && impact.lands.length === 0; t += DT) run(DT);
    expect(sprite.played.has('run')).toBe(true);
    expect(sprite.played.has('walk')).toBe(false);
  });

  it('쓰러진 적은 맞는 순간 바로 사라지지 않고, 구겨지며 옅어진 뒤에 사라진다', () => {
    const { scene, foes, impact, run } = stage();
    scene.begin();
    for (let t = 0; t < 600 && impact.dissolves.length === 0; t += DT) run(DT, () => 'skill');
    const name = impact.dissolves[0]!;
    const foe = foes.find((_, i) => ENCOUNTERS.sentinels.enemies[i]!.name === name)!;
    const sprite = (foe.body as unknown as { sprite: FakeSprite }).sprite;
    // 흩어지기 시작한 순간에는 아직 보인다.
    expect(foe.body.root.visible).toBe(true);
    run(0.3);
    expect(foe.body.root.visible).toBe(true);
    expect(sprite.opacity).toBeLessThan(1);
    expect(foe.body.root.scale.y).toBeLessThan(1);
    run(0.5);
    expect(foe.body.root.visible).toBe(false);
  });

  it('원거리형은 제자리에서 탄을 쏘고, 탄이 닿은 뒤에 맞는다', () => {
    const { scene, screen, arena, impact, effects, run } = stage();
    scene.begin();
    let edaTurn = false;
    for (let t = 0; t < 60 && effects.launches.length === 0; t += DT) {
      run(DT);
      if (screen.offered && !scene.finished) {
        edaTurn = screen.offered.name === '에다';
        screen.orders!.command(edaTurn ? 'attack' : 'guard');
      }
    }
    expect(edaTurn).toBe(true);
    const home = arena.plan!.party[2]!;
    const shot = effects.launches[0]!;
    // 탄은 에다의 자리 바로 앞, 몸 중간보다 높은 곳에서 나가 적의 가슴으로 간다.
    expect(shot.from.x).toBeGreaterThan(home.x);
    expect(shot.from.x - home.x).toBeLessThan(1.2);
    expect(shot.from.y).toBeGreaterThan(BODY.height * 0.5);
    const before = impact.lands.length;
    run(0.5);
    expect(impact.lands.length).toBeGreaterThan(before);
    expect(impact.lands.at(-1)!.from.x).toBeCloseTo(home.x, 1);
  });

  it('맞는 순간마다 손맛 연출에 맞은 결과를 넘긴다', () => {
    const { scene, impact, run } = stage();
    scene.begin();
    run(600, () => 'skill');
    expect(impact.lands.length).toBeGreaterThan(0);
    // 쓰러뜨린 한 방은 쓰러졌다고 알려 준다.
    expect(impact.lands.some((land) => land.report.felled)).toBe(true);
  });

  it('고유 기술에 따로 정한 연출이 있으면 그 기술에만 그 연출을 쓴다', () => {
    const { scene, screen, effects, impact, run } = stage({ signature: true });
    scene.begin();
    run(20);
    expect(screen.offered?.name).toBe('리시엔');
    // 기본 공격은 평소처럼 달려가 때릴 뿐, 붉은 달은 뜨지 않는다.
    screen.orders!.command('attack');
    run(3);
    expect(impact.lands.length).toBeGreaterThan(0);
    expect(effects.moons).toHaveLength(0);
    expect(effects.drains).toHaveLength(0);
  });

  it('혈월 찌르기는 맞히는 자리에 붉은 달을 띄우고, 돌아온 뒤 대상의 기운을 리시엔에게 끌어온다', () => {
    const { scene, screen, arena, effects, impact, run } = stage({ signature: true });
    scene.begin();
    run(20);
    expect(screen.offered?.name).toBe('리시엔');
    screen.orders!.command('skill');
    for (let t = 0; t < 3 && impact.lands.length === 0; t += DT) run(DT);
    // 맞는 순간 이미 대상의 가슴 높이에 달이 떠 있다.
    expect(effects.moons).toHaveLength(1);
    const target = impact.lands[0]!;
    expect(effects.moons[0]!.x).toBeCloseTo(target.at.x, 1);
    expect(effects.moons[0]!.y).toBeGreaterThan(BODY.height * 0.4);
    run(3);
    // 기운은 대상에게서 나와 제자리로 돌아온 리시엔에게 닿는다.
    const home = arena.plan!.party[0]!;
    expect(effects.drains).toHaveLength(1);
    expect(effects.drains[0]!.from.x).toBeCloseTo(target.at.x, 1);
    expect(effects.drains[0]!.to.x).toBeCloseTo(home.x, 1);
    expect(effects.drains[0]!.to.z).toBeCloseTo(home.z, 1);
  });

  it('흡혈한 만큼을 리시엔 곁에 띄운다', () => {
    const { scene, screen, run } = stage({ signature: true });
    scene.begin();
    run(20);
    screen.orders!.command('skill');
    run(4);
    expect(screen.floats.some((text) => text.startsWith('흡혈 +'))).toBe(true);
  });

  it('종지기의 내려치기는 맞는 사람의 발밑에서 충격 고리를 퍼뜨린다', () => {
    const { scene, effects, impact, run } = stage({ slam: true });
    scene.begin();
    run(60, () => 'guard');
    expect(effects.tolls.length).toBeGreaterThan(0);
    const toll = effects.tolls[0]!;
    // 땅에서 퍼지므로 높이는 0이고, 맞은 사람이 선 자리에 생긴다.
    expect(toll.y).toBe(0);
    expect(impact.lands.some((land) => Math.hypot(land.at.x - toll.x, land.at.z - toll.z) < 0.1)).toBe(true);
  });

  it('달려드는 근접형은 출발한 발밑에서 흙먼지를 일으킨다', () => {
    const { scene, effects, run } = stage({ slam: true });
    scene.begin();
    run(60, () => 'guard');
    // 종지기는 적 쪽(x 4 근처)에서 아군 쪽으로 달려 나가므로, 흙먼지는 땅 높이에서 적 진영 쪽에 생긴다.
    expect(effects.dashes.length).toBeGreaterThan(0);
    expect(effects.dashes[0]!.y).toBe(0);
    expect(effects.dashes[0]!.x).toBeGreaterThan(1.5);
  });
});
