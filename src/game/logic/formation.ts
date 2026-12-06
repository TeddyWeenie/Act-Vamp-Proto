import { screenRight, screenUp, type Vec2 } from './view';

/** 전투 대형의 방향. sides는 아군이 화면 왼쪽, 적이 오른쪽. ranks는 아군이 화면 아래, 적이 위. */
export type FormationAxis = 'sides' | 'ranks';

export interface FormationShape {
  readonly axis: FormationAxis;
  /** 가운데에서 각 편의 줄까지의 거리. */
  readonly reach: number;
  /** 같은 편끼리 떨어지는 간격. */
  readonly spacing: number;
  /** 줄을 비스듬히 세우는 정도. 서로 겹쳐 보이지 않게 한 사람씩 어긋나게 선다. */
  readonly stagger: number;
}

export interface FormationPlan {
  readonly centre: Vec2;
  readonly party: readonly Vec2[];
  readonly enemies: readonly Vec2[];
  /** 아군이 적을 볼 때의 방향. 적은 그 반대를 본다. */
  readonly partyFacing: Vec2;
}

export const DEFAULT_FORMATION: FormationShape = { axis: 'sides', reach: 3.1, spacing: 2.1, stagger: 0.75 };

/** 대형을 세우는 화면 기준의 두 방향(지면 위). toFoes는 아군에서 적 쪽, across는 같은 편이 늘어서는 쪽이다. */
interface FormationFrame {
  readonly toFoes: Vec2;
  readonly across: Vec2;
}

/**
 * 화면 기준으로 대형의 방향을 정한다. 카메라를 돌린 시점(아이소메트릭)에서도 아군은 화면 왼쪽, 적은 오른쪽에 선다.
 * across는 화면 아래쪽(카메라 쪽)으로 잡아, 돌리지 않은 시점에서는 예전과 같은 자리가 나온다.
 */
function frameFor(axis: FormationAxis, azimuth: number): FormationFrame {
  const right = screenRight(azimuth);
  const up = screenUp(azimuth);
  // 0을 더해 -0을 0으로 바꾼다(돌리지 않은 시점에서 예전 값과 똑같게).
  const clean = (v: Vec2): Vec2 => ({ x: v.x + 0, z: v.z + 0 });
  const down = { x: -up.x, z: -up.z };
  return axis === 'sides'
    ? { toFoes: clean(right), across: clean(down) }
    : { toFoes: clean(up), across: clean(right) };
}

/** 한 편의 자리를 줄 세운다. side는 가운데에서 어느 쪽인지(-1 또는 1). */
function line(
  centre: Vec2,
  count: number,
  side: number,
  shape: FormationShape,
  frame: FormationFrame,
): Vec2[] {
  return Array.from({ length: count }, (_, i) => {
    const along = (i - (count - 1) / 2) * shape.spacing;
    // 가운데 사람이 가장 앞에 서도록, 줄의 끝으로 갈수록 뒤로 물러난다.
    const away = side * (shape.reach + Math.abs(i - (count - 1) / 2) * shape.stagger);
    return {
      x: centre.x + frame.toFoes.x * away + frame.across.x * along,
      z: centre.z + frame.toFoes.z * away + frame.across.z * along,
    };
  });
}

/** 가운데를 기준으로 양쪽 편의 자리를 정한다. azimuth는 카메라를 수직축으로 돌린 각(라디안)이다. */
export function layoutFormation(
  centre: Readonly<Vec2>,
  partyCount: number,
  enemyCount: number,
  shape: FormationShape = DEFAULT_FORMATION,
  azimuth = 0,
): FormationPlan {
  const c = { x: centre.x, z: centre.z };
  const frame = frameFor(shape.axis, azimuth);
  return {
    centre: c,
    party: line(c, partyCount, -1, shape, frame),
    enemies: line(c, enemyCount, 1, shape, frame),
    partyFacing: { x: frame.toFoes.x, z: frame.toFoes.z },
  };
}

/** 가까운 곳부터 살피는 순서: 제자리, 그다음 점점 넓어지는 여덟 방향. */
function* nearby(origin: Readonly<Vec2>, maxRadius: number, stepSize: number): Generator<Vec2> {
  yield { x: origin.x, z: origin.z };
  for (let radius = stepSize; radius <= maxRadius + 1e-9; radius += stepSize) {
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      yield { x: origin.x + Math.cos(angle) * radius, z: origin.z + Math.sin(angle) * radius };
    }
  }
}

/** 아군이 가리면 적이 가리는 것보다 이만큼 더 나쁘게 친다. 내 캐릭터가 안 보이면 명령을 고를 수 없다. */
const ALLY_HIDDEN_WEIGHT = 3;

/**
 * 만난 자리 가까이에서, 모든 사람이 건물이나 소품과 겹치지 않고 설 수 있는 대형을 찾는다.
 * 걷던 자리에서 싸우되 캐릭터가 벽이나 계단에 파묻히지 않게 하려는 것이다.
 * 되도록 아무도 건물, 나무, 통, 울타리 뒤에 가리지 않는 자리(isSeen)를 고른다.
 * 그런 자리가 없으면 겹치지 않는 자리 가운데 가리는 사람이 가장 적은 곳(아군을 더 무겁게 침)을 고른다.
 * 끝내 못 찾으면 만난 자리 그대로의 대형을 돌려준다(그때는 걸어가다 막힌 곳에 선다).
 */
export function findClearFormation(
  origin: Readonly<Vec2>,
  partyCount: number,
  enemyCount: number,
  isClear: (point: Readonly<Vec2>) => boolean,
  shape: FormationShape = DEFAULT_FORMATION,
  maxRadius = 8,
  isSeen: (point: Readonly<Vec2>) => boolean = () => true,
  azimuth = 0,
): FormationPlan {
  let best: FormationPlan | null = null;
  let bestHidden = Infinity;
  for (const centre of nearby(origin, maxRadius, 1)) {
    const plan = layoutFormation(centre, partyCount, enemyCount, shape, azimuth);
    if (![...plan.party, ...plan.enemies].every(isClear)) continue;
    const hidden =
      plan.party.filter((p) => !isSeen(p)).length * ALLY_HIDDEN_WEIGHT +
      plan.enemies.filter((p) => !isSeen(p)).length;
    // 가까운 곳부터 살피므로, 다 보이는 자리를 처음 만나면 그곳이 가장 가까운 좋은 자리다.
    if (hidden === 0) return plan;
    if (hidden < bestHidden) {
      best = plan;
      bestHidden = hidden;
    }
  }
  return best ?? layoutFormation(origin, partyCount, enemyCount, shape, azimuth);
}
