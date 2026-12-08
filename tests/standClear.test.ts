import { describe, expect, it } from 'vitest';
import { COMPANIONS, CORE_GUARDS, CORE_PARTY_SPOTS, REACTOR, SENTINELS } from '../src/data/chapter1Scene';
import { LUCIEN_CARDINAL } from '../src/data/sprites';
import { overlapsOnScreen } from '../src/game/logic/formation';
import { isoView, screenUp } from '../src/game/logic/view';
import { TOWN_TOP_PROPS } from '../src/data/town';
import { RIVERSIDE } from '../src/data/townsfolk';

/** 몸 둘레와 소품 사이에 남길 틈. 그림이 몸 반지름보다 넓어서, 딱 붙으면 화면에서는 겹쳐 보인다. */
const MARGIN = 0.4;

const boxes = [
  ...TOWN_TOP_PROPS.map((p) => ({ x: p.x, z: p.z, ...p.block! })),
  { x: REACTOR.site.x, z: REACTOR.site.z, ...REACTOR.site.block },
];

function gapToBox(point: { x: number; z: number }, box: (typeof boxes)[number]): number {
  const dx = Math.max(Math.abs(point.x - box.x) - box.width / 2, 0);
  const dz = Math.max(Math.abs(point.z - box.z) - box.depth / 2, 0);
  return Math.hypot(dx, dz);
}

const groups = {
  'SENTINELS(동력로 앞 파수기)': SENTINELS,
  'CORE_GUARDS(핵심부 문지기)': CORE_GUARDS,
  'RIVERSIDE(빈터 그림자)': RIVERSIDE.foes,
};

describe('적이 처음 서 있는 자리', () => {
  for (const [name, specs] of Object.entries(groups)) {
    it(`${name}: 울타리·통·나무·동력로에 몸이 걸치지 않는다`, () => {
      for (const spec of specs) {
        for (const box of boxes) {
          expect(gapToBox(spec.start, box), `${spec.id} ↔ (${box.x}, ${box.z})`).toBeGreaterThanOrEqual(
            spec.body.radius + MARGIN,
          );
        }
      }
    });

    it(`${name}: 서로 몸이 겹치지 않는다`, () => {
      for (const a of specs) {
        for (const b of specs) {
          if (a === b) continue;
          const gap = Math.hypot(a.start.x - b.start.x, a.start.z - b.start.z);
          expect(gap, `${a.id} ↔ ${b.id}`).toBeGreaterThanOrEqual(a.body.radius + b.body.radius + MARGIN);
        }
      }
    });
  }
});

/** 이보다 낮은 소품(울타리, 통)은 뒤에 있어도 그림이 몸을 가로질러 보인다. */
const LOW_PROP = 2.5;

const scenery = [
  ...TOWN_TOP_PROPS.map((p) => ({ position: { x: p.x, z: p.z }, block: p.block!, height: p.height })),
  { position: { x: REACTOR.site.x, z: REACTOR.site.z }, block: REACTOR.site.block, height: REACTOR.height },
].map(({ position, block, height }) => ({
  position,
  radius: Math.max(block.width, block.depth) / 2,
  height,
}));

describe('핵심부에 들어설 때 일행이 서는 자리', () => {
  const party = CORE_PARTY_SPOTS.map((position, i) => ({
    position,
    radius: i === 0 ? 0.45 : COMPANIONS[i - 1]!.body.radius,
    height: i === 0 ? LUCIEN_CARDINAL.height : COMPANIONS[i - 1]!.body.height,
  }));
  const guards = CORE_GUARDS.map((spec) => ({
    position: spec.start,
    radius: spec.body.radius,
    height: spec.body.height,
  }));

  it('주인공과 동료 수만큼 있다', () => {
    expect(CORE_PARTY_SPOTS).toHaveLength(COMPANIONS.length + 1);
  });

  it('울타리·통·나무·동력로에 몸이 걸치지 않는다', () => {
    for (const body of party)
      for (const box of boxes)
        expect(gapToBox(body.position, box)).toBeGreaterThanOrEqual(body.radius + MARGIN);
  });

  it('아이소 화면에서 일행과 문지기 누구끼리도 겹치지 않는다', () => {
    const view = isoView();
    const up = screenUp(view.azimuth);
    const everyone = [...party, ...guards];
    // 소품은 앞에 서서 몸을 가리면 안 되고, 울타리·통처럼 낮은 것은 뒤에 있어도 몸을 가로질러 보이면 안 된다.
    // 키 큰 나무·동력로가 뒤에 있는 것은 배경이라 괜찮다.
    const depth = (p: { x: number; z: number }) => p.x * up.x + p.z * up.z;
    for (const a of everyone)
      for (const prop of scenery) {
        const inFront = depth(prop.position) < depth(a.position);
        if (inFront || prop.height < LOW_PROP)
          expect(overlapsOnScreen(a, prop, view), JSON.stringify([a.position, prop.position])).toBe(false);
      }
    for (const a of everyone)
      for (const b of everyone)
        if (a !== b)
          expect(overlapsOnScreen(a, b, view), JSON.stringify([a.position, b.position])).toBe(false);
  });
});
