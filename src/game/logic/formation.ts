import { screenRight, screenUp, type Vec2, type ViewAngle } from './view';

/**
 * 전투 대형의 방향. sides는 아군이 화면 왼쪽, 적이 오른쪽. ranks는 아군이 화면 아래, 적이 위.
 * diagonal은 화면에서 45도 틀어 대각선으로 마주 선다. 네 대각선(앞-오른쪽 FR, 앞-왼쪽 FL, 뒤-오른쪽 BR, 뒤-왼쪽 BL)
 * 가운데 만난 방향(아군에서 적 쪽)에 가장 가까운 쪽을 아군이 보고, 적은 그 반대를 본다.
 * 아이소메트릭 시점에서는 네 대각선이 땅의 축과 나란해 대각선 4방향 동작과 맞는다.
 */
export type FormationAxis = 'sides' | 'ranks' | 'diagonal';

export interface FormationShape {
  readonly axis: FormationAxis;
  /** 가운데에서 각 편의 줄까지의 거리. */
  readonly reach: number;
  /** 같은 편끼리 떨어지는 간격. */
  readonly spacing: number;
  /** 적끼리 떨어지는 간격. 보스처럼 큰 적은 그림이 넓어 spacing으로는 화면에서 포개진다. 없으면 spacing. */
  readonly enemySpacing?: number;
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

/** 아이소메트릭 시점의 대형: 간격은 그대로 두고, 방향은 만난 방향에 따라 네 대각선 가운데 하나로 정한다. */
export const ISO_FORMATION: FormationShape = { ...DEFAULT_FORMATION, axis: 'diagonal' };

/** 대형을 세우는 화면 기준의 두 방향(지면 위). toFoes는 아군에서 적 쪽, across는 같은 편이 늘어서는 쪽이다. */
interface FormationFrame {
  readonly toFoes: Vec2;
  readonly across: Vec2;
}

/** 화면에서 본 네 대각선(지면 위 방향). 앞은 화면 아래(카메라 쪽)다. 순서는 FR, FL, BR, BL. */
export function screenDiagonals(azimuth = 0): readonly Vec2[] {
  const right = screenRight(azimuth);
  const up = screenUp(azimuth);
  const h = Math.SQRT1_2;
  const mix = (r: number, u: number): Vec2 => ({
    x: (right.x * r + up.x * u) * h + 0,
    z: (right.z * r + up.z * u) * h + 0,
  });
  return [mix(1, -1), mix(-1, -1), mix(1, 1), mix(-1, 1)];
}

/** 네 대각선을 toward에 가까운 순서로 늘어놓는다. toward가 없으면 앞-오른쪽(FR)부터다. */
function diagonalsToward(azimuth: number, toward?: Readonly<Vec2>): Vec2[] {
  const all = [...screenDiagonals(azimuth)];
  if (!toward || Math.hypot(toward.x, toward.z) < 1e-6) return all;
  const score = (d: Vec2) => d.x * toward.x + d.z * toward.z;
  // 같은 점수면 원래 순서(FR, FL, BR, BL)를 지킨다.
  return all
    .map((d, i) => ({ d, i }))
    .sort((a, b) => score(b.d) - score(a.d) || a.i - b.i)
    .map(({ d }) => d);
}

/**
 * 화면 기준으로 대형의 방향을 정한다. sides에서는 카메라를 돌린 시점에서도 아군은 화면 왼쪽, 적은 오른쪽에 선다.
 * across는 화면 아래쪽(카메라 쪽)으로 잡아, 돌리지 않은 시점에서는 예전과 같은 자리가 나온다.
 * diagonal에서는 toFoes를 받은 대각선으로 두고, across는 그것을 화면에서 시계 방향으로 90도 돌린 쪽이다.
 */
function frameFor(axis: FormationAxis, azimuth: number, diagonal?: Readonly<Vec2>): FormationFrame {
  const right = screenRight(azimuth);
  const up = screenUp(azimuth);
  // 0을 더해 -0을 0으로 바꾼다(돌리지 않은 시점에서 예전 값과 똑같게).
  const clean = (v: Vec2): Vec2 => ({ x: v.x + 0, z: v.z + 0 });
  const down = { x: -up.x, z: -up.z };
  if (axis === 'sides') return { toFoes: clean(right), across: clean(down) };
  if (axis === 'ranks') return { toFoes: clean(up), across: clean(right) };
  const toFoes = diagonal ?? screenDiagonals(azimuth)[0]!;
  return { toFoes: clean(toFoes), across: clean({ x: -toFoes.z, z: toFoes.x }) };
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
    const spacing = side > 0 ? (shape.enemySpacing ?? shape.spacing) : shape.spacing;
    const along = (i - (count - 1) / 2) * spacing;
    // 가운데 사람이 가장 앞에 서도록, 줄의 끝으로 갈수록 뒤로 물러난다.
    const away = side * (shape.reach + Math.abs(i - (count - 1) / 2) * shape.stagger);
    return {
      x: centre.x + frame.toFoes.x * away + frame.across.x * along,
      z: centre.z + frame.toFoes.z * away + frame.across.z * along,
    };
  });
}

/**
 * 가운데를 기준으로 양쪽 편의 자리를 정한다. azimuth는 카메라를 수직축으로 돌린 각(라디안)이다.
 * toward는 아군에서 적 쪽으로 만난 방향이다. diagonal 대형은 네 대각선 가운데 여기에 가장 가까운 쪽을 고른다.
 */
export function layoutFormation(
  centre: Readonly<Vec2>,
  partyCount: number,
  enemyCount: number,
  shape: FormationShape = DEFAULT_FORMATION,
  azimuth = 0,
  toward?: Readonly<Vec2>,
): FormationPlan {
  const diagonal = shape.axis === 'diagonal' ? diagonalsToward(azimuth, toward)[0] : undefined;
  return arrange(centre, partyCount, enemyCount, shape, frameFor(shape.axis, azimuth, diagonal));
}

function arrange(
  centre: Readonly<Vec2>,
  partyCount: number,
  enemyCount: number,
  shape: FormationShape,
  frame: FormationFrame,
): FormationPlan {
  const c = { x: centre.x, z: centre.z };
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

/** diagonal 대형이 만난 방향 그대로 설 자리를 먼저 찾아보는 반경. 이보다 멀면 다른 대각선도 함께 살핀다. */
const PREFERRED_RADIUS = 4;

/** 아군이 가리면 적이 가리는 것보다 이만큼 더 나쁘게 친다. 내 캐릭터가 안 보이면 명령을 고를 수 없다. */
const ALLY_HIDDEN_WEIGHT = 3;

/**
 * 만난 자리 가까이에서, 모든 사람이 건물이나 소품과 겹치지 않고 설 수 있는 대형을 찾는다.
 * 걷던 자리에서 싸우되 캐릭터가 벽이나 계단에 파묻히지 않게 하려는 것이다.
 * 되도록 아무도 건물, 나무, 통, 울타리 뒤에 가리지 않는 자리(isSeen)를 고른다.
 * 그런 자리가 없으면 겹치지 않는 자리 가운데 가리는 사람이 가장 적은 곳(아군을 더 무겁게 침)을 고른다.
 * 끝내 못 찾으면 만난 자리 그대로의 대형을 돌려준다(그때는 걸어가다 막힌 곳에 선다).
 *
 * diagonal 대형은 먼저 만난 방향에 가장 가까운 대각선으로, 만난 곳에서 preferredRadius 안을 살핀다.
 * 거기서 다 보이는 자리가 없으면 가까운 곳부터 네 대각선을 만난 방향에 가까운 순서로 모두 살핀다.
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
  toward?: Readonly<Vec2>,
): FormationPlan {
  const frames =
    shape.axis === 'diagonal'
      ? diagonalsToward(azimuth, toward).map((d) => frameFor('diagonal', azimuth, d))
      : [frameFor(shape.axis, azimuth)];
  const preferred = frames[0]!;
  const tries = function* (): Generator<FormationPlan> {
    if (frames.length > 1) {
      for (const centre of nearby(origin, Math.min(PREFERRED_RADIUS, maxRadius), 1)) {
        yield arrange(centre, partyCount, enemyCount, shape, preferred);
      }
    }
    for (const centre of nearby(origin, maxRadius, 1)) {
      for (const frame of frames) yield arrange(centre, partyCount, enemyCount, shape, frame);
    }
  };
  let best: FormationPlan | null = null;
  let bestHidden = Infinity;
  for (const plan of tries()) {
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
  return best ?? arrange(origin, partyCount, enemyCount, shape, preferred);
}

/** 이미 서 있는 사람 한 명: 자리, 발밑 반지름, 키. */
export interface Occupant {
  readonly position: Readonly<Vec2>;
  readonly radius: number;
  readonly height: number;
}

/** 사람끼리 몸 둘레 사이에 남길 틈. 그림이 발밑 원보다 넓어서, 딱 붙으면 화면에서는 몸이 겹쳐 보인다. */
export const PERSON_GAP = 0.6;

/** 그림의 반너비를 키에 견준 값. 발밑 반지름보다 그림(팔, 무기, 옷자락)이 넓다. */
const SPRITE_HALF_WIDTH = 0.35;

/** 대형에서 이웃한 그림 사이에 남기는 화면 가로 틈. */
const LINE_GAP = 0.3;

/** 화면에서 그림이 차지하는 반너비(땅 단위). */
export function halfWidthOf(body: { readonly radius: number; readonly height: number }): number {
  return Math.max(body.radius, body.height * SPRITE_HALF_WIDTH);
}

/**
 * 대각선 대형에서 이웃한 두 사람이 화면에서 포개지지 않는 줄 간격. 대각선으로 늘어서므로 간격의 √½만큼만
 * 화면 가로로 벌어진다. 그만큼 나눠 두 그림의 반너비 합(과 작은 틈)이 화면 가로에 들어가게 한다.
 */
export function diagonalSpacingFor(
  bodies: readonly { readonly radius: number; readonly height: number }[],
): number {
  let widest = 0;
  for (let i = 1; i < bodies.length; i++) {
    widest = Math.max(widest, halfWidthOf(bodies[i - 1]!) + halfWidthOf(bodies[i]!) + LINE_GAP);
  }
  return widest / Math.SQRT1_2;
}

/**
 * 두 사람의 그림이 화면에서 겹치는지. 화면 가로로 충분히 떨어졌거나, 뒤에 선 사람의 발이 앞사람 머리보다
 * 화면에서 위에 있으면 겹치지 않는다. 땅 위 거리만 보면 카메라 쪽으로 줄지어 선 두 사람이 화면에서는 포개진다.
 */
export function overlapsOnScreen(a: Occupant, b: Occupant, view: ViewAngle, gap = PERSON_GAP): boolean {
  const right = screenRight(view.azimuth);
  const up = screenUp(view.azimuth);
  const dx = b.position.x - a.position.x;
  const dz = b.position.z - a.position.z;
  if (Math.abs(dx * right.x + dz * right.z) >= halfWidthOf(a) + halfWidthOf(b) + gap) return false;
  const lift = Math.sin(view.elevation);
  const tall = Math.cos(view.elevation);
  const footA = (a.position.x * up.x + a.position.z * up.z) * lift;
  const footB = (b.position.x * up.x + b.position.z * up.z) * lift;
  return footA < footB + b.height * tall + gap && footB < footA + a.height * tall + gap;
}
