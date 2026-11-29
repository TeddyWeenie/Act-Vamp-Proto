import { describe, expect, it } from 'vitest';
import { FORGE_RULES } from '../src/data/forge';
import {
  FORGE_DOOR,
  FORGE_EXIT,
  FORGE_INSIDE,
  FORGE_PROPS,
  FORGE_ROOM,
  SMITH_SPOT,
} from '../src/data/forgeScene';
import { HERO_SPECS, START_SUPPLIES } from '../src/data/party';
import { Escort } from '../src/game/control/Escort';
import { ScriptedController } from '../src/game/control/ScriptedController';
import { Trail } from '../src/game/control/TrailFollow';
import type { Vec2 } from '../src/game/logic/view';
import { ForgeCounter } from '../src/game/story/ForgeCounter';
import { ForgeScene } from '../src/game/story/ForgeScene';
import { PassageScene } from '../src/game/story/PassageScene';
import { Smithy } from '../src/game/story/Smithy';
import type { ForgeDesk } from '../src/game/story/screens';
import { CollisionMap } from '../src/game/systems/CollisionMap';
import { Forge } from '../src/progress/Forge';
import { Campaign } from '../src/story/Campaign';

const TOWN = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
const ROOM = { minX: -7, maxX: 7, minZ: -83.6, maxZ: -75.5 };

describe('떨어진 두 구역(마을과 대장간 방)', () => {
  const map = new CollisionMap(TOWN);
  map.addArea(ROOM);

  it('걸을 때는 지금 선 구역 밖으로 나가지 못한다', () => {
    // 방 앞쪽 끝에서 아래로 걸어도 방 밖(마을 쪽)으로 새어 나가지 않는다.
    const end = map.move({ x: 0, z: -76 }, { x: 0, z: 1 }, 10, 0.4);
    expect(end.z).toBeLessThanOrEqual(ROOM.maxZ);
    expect(end.z).toBeGreaterThan(-77);
    // 마을에서 걸으면 마을 끝에서 멈춘다.
    expect(map.move({ x: 0, z: -19 }, { x: 0, z: -1 }, 10, 0.4).z).toBeGreaterThanOrEqual(TOWN.minZ);
  });

  it('두 구역 어디든 비어 있는 자리로 본다', () => {
    expect(map.isClear({ x: 0, z: -80 }, 0.4)).toBe(true);
    expect(map.isClear({ x: 0, z: 0 }, 0.4)).toBe(true);
    expect(map.isClear({ x: 0, z: -50 }, 0.4)).toBe(false);
  });

  it('구역 밖의 점은 가장 가까운 구역 안으로 당긴다', () => {
    expect(map.clamp({ x: 0, z: -90 })).toEqual({ x: 0, z: ROOM.minZ });
    expect(map.clamp({ x: 30, z: 0 })).toEqual({ x: TOWN.maxX, z: 0 });
  });
});

describe('대장간 배치', () => {
  const inside = (p: Readonly<Vec2>) => {
    const { centre, width, depth, wallGap } = FORGE_ROOM;
    return (
      p.x > centre.x - width / 2 &&
      p.x < centre.x + width / 2 &&
      p.z > centre.z - depth / 2 + wallGap &&
      p.z < centre.z + depth / 2
    );
  };

  it('들어온 자리, 대장장이, 문간은 방 안에 있다', () => {
    for (const point of [FORGE_INSIDE.hero, ...FORGE_INSIDE.companions, SMITH_SPOT.start]) {
      expect(inside(point)).toBe(true);
    }
    // 문간은 방 앞쪽 끝에 걸쳐 있어 아래로 걸어 내려오면 닿는다.
    expect(FORGE_EXIT.centre.z + FORGE_EXIT.radius).toBeGreaterThan(
      FORGE_ROOM.centre.z + FORGE_ROOM.depth / 2,
    );
  });

  it('문을 지나 선 자리가 곧바로 다시 문에 걸리지 않는다', () => {
    const gap = (a: Readonly<Vec2>, b: Readonly<Vec2>) => Math.hypot(a.x - b.x, a.z - b.z);
    expect(gap(FORGE_INSIDE.hero, FORGE_EXIT.centre)).toBeGreaterThan(FORGE_EXIT.radius + 0.5);
    expect(gap(FORGE_DOOR.hero, FORGE_DOOR.centre)).toBeGreaterThan(FORGE_DOOR.radius + 0.5);
    // 들어온 자리에서 대장장이에게 말을 걸 수 있는 거리도 아니어서, 들어오자마자 안내가 뜨지 않는다.
    expect(gap(FORGE_INSIDE.hero, SMITH_SPOT.start)).toBeGreaterThan(SMITH_SPOT.talkRadius);
  });

  it('소품은 방 안에 있고 들어온 자리를 막지 않는다', () => {
    for (const prop of FORGE_PROPS) {
      expect(inside(prop)).toBe(true);
      const { x, z } = FORGE_INSIDE.hero;
      const blocked =
        Math.abs(x - prop.x) < prop.block.width / 2 + 0.5 &&
        Math.abs(z - prop.z) < prop.block.depth / 2 + 0.5;
      expect(blocked).toBe(false);
    }
  });
});

describe('문 지나기(PassageScene)', () => {
  it('막이 다 덮인 순간 한 번만 옮기고, 다시 걷힌 뒤 끝난다', () => {
    const covers: number[] = [];
    let crossed = 0;
    const scene = new PassageScene({ cover: (amount) => covers.push(amount) }, () => (crossed += 1));
    scene.begin();
    expect(covers.at(-1)).toBe(0);
    scene.update(0.2);
    expect(crossed).toBe(0);
    expect(covers.at(-1)).toBeGreaterThan(0);
    scene.update(0.2);
    expect(crossed).toBe(1);
    expect(covers.at(-1)).toBe(1);
    scene.update(0.2);
    scene.update(0.2);
    expect(crossed).toBe(1);
    expect(scene.finished).toBe(false);
    scene.update(0.2);
    expect(scene.finished).toBe(true);
    expect(covers.at(-1)).toBe(0);
    expect(scene.next()).toBeNull();
  });
});

describe('대장간 창구', () => {
  const setup = () => {
    const campaign = new Campaign(HERO_SPECS, START_SUPPLIES);
    let hammered = 0;
    const counter = new ForgeCounter(campaign, new Forge(FORGE_RULES), { hammer: () => (hammered += 1) });
    return { campaign, counter, hammered: () => hammered };
  };

  it('강화하면 값을 치르고 대장장이가 망치질한다', () => {
    const { campaign, counter, hammered } = setup();
    const lucien = campaign.party[0]!;
    const price = counter.price(lucien, 'weapon')!;
    const gold = campaign.supplies.gold;
    expect(counter.upgrade(lucien, 'weapon')).toBeNull();
    expect(lucien.weaponLevel).toBe(1);
    expect(campaign.supplies.gold).toBe(gold - price.gold);
    expect(hammered()).toBe(1);
  });

  it('값이 모자라면 까닭을 돌려주고 망치질하지 않는다', () => {
    const { campaign, counter, hammered } = setup();
    const lucien = campaign.party[0]!;
    campaign.supplies.spend({ gold: campaign.supplies.gold, shards: 0 });
    expect(counter.canUpgrade(lucien, 'armor')).toBe(false);
    expect(counter.upgrade(lucien, 'armor')).toBe('은화 또는 혈정석이 부족합니다.');
    expect(lucien.armorLevel).toBe(0);
    expect(hammered()).toBe(0);
  });

  it('화면을 닫으면 여정을 저장하고 장면이 끝난다', () => {
    const { campaign, counter } = setup();
    let close: (() => void) | null = null;
    let opened: ForgeDesk | null = null;
    const saved: Campaign[] = [];
    const scene = new ForgeScene(
      {
        open: (desk, onClose) => {
          opened = desk;
          close = onClose;
        },
      },
      counter,
      campaign,
      { save: (c) => saved.push(c) },
    );
    scene.begin();
    expect(opened).toBe(counter);
    expect(scene.finished).toBe(false);
    close!();
    expect(saved).toEqual([campaign]);
    expect(scene.finished).toBe(true);
  });
});

describe('대장장이의 망치질', () => {
  it('혼자서도 박자마다 두드리고, 강화하면 박자를 새로 센다', () => {
    const lead = new ScriptedController();
    const smithy = new Smithy(lead, 2);
    smithy.update(1.5);
    expect(lead.takeAttack()).toBe(false);
    smithy.update(0.6);
    expect(lead.takeAttack()).toBe(true);
    smithy.update(1.5);
    smithy.hammer();
    expect(lead.takeAttack()).toBe(true);
    smithy.update(1.5);
    expect(lead.takeAttack()).toBe(false);
  });
});

describe('문을 지난 뒤 일행 다시 세우기', () => {
  const body = (x: number, z: number) => {
    const state = { position: { x, z }, placeAt: (p: Readonly<Vec2>) => (state.position = { ...p }) };
    return state;
  };

  it('따라 걷던 동료는 새 자리에 서고, 지나온 길은 지워진다', () => {
    const hero = { position: { x: 0, z: 0 } };
    const trail = new Trail(hero);
    const wolf = body(-1, 1);
    const escort = new Escort(trail, [{ body: wolf, lead: new ScriptedController(), lag: 1.7 }]);
    escort.follow();
    hero.position = { x: 0, z: -77.4 };
    escort.regroup([{ x: -1.3, z: -76.6 }]);
    expect(wolf.position).toEqual({ x: -1.3, z: -76.6 });
    expect(trail.pointBehind(5)).toEqual({ x: 0, z: -77.4 });
  });

  it('아직 합류하지 않은 동료는 제자리에 둔다', () => {
    const hero = { position: { x: 0, z: 0 } };
    const wolf = body(-5.5, -1.3);
    const escort = new Escort(new Trail(hero), [{ body: wolf, lead: new ScriptedController(), lag: 1.7 }]);
    escort.regroup([{ x: -1.3, z: -76.6 }]);
    expect(wolf.position).toEqual({ x: -5.5, z: -1.3 });
  });
});
