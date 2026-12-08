import type { Clip } from '../game/logic/animation';
import type { Pose } from '../game/states/characterStates';

import {
  BASIC_MOTIONS,
  DIAGONALS,
  EDA_CAST_KEYS,
  FOE_ATTACK_KEYS,
  FOE_MOTIONS,
  IDLE_FPS,
  KEY_POSE_FIGURE_PX,
  LUCIEN_THRUST_KEYS,
  WOLF_SLASH_KEYS,
  keyPoseUrl,
  motionUrl,
  type BasicMotion,
  type Diagonal,
  type KeyPoseStrip,
  type MotionStrip,
} from './keyPoses';
import { CELL, FIGURE_HEIGHT } from './spriteCell';

// 칸 규격은 keyPoses.ts와 함께 쓰므로 따로 두고(서로 부르는 고리를 피함), 예전처럼 여기서도 꺼내 쓸 수 있게 한다.
export { CELL, FIGURE_HEIGHT, FOOT_MARGIN } from './spriteCell';

export interface SpriteClip extends Clip {
  url: string;
  /**
   * 그림 속 캐릭터가 원래 바라보는 화면 방향. 반대쪽을 볼 때만 좌우를 뒤집는다.
   * 정면이나 뒷면처럼 좌우가 없는 그림은 'center'로 적고 뒤집지 않는다.
   */
  faces: 'left' | 'right' | 'center';
  /** 띠마다 그려진 크기가 조금씩 달라, 머리 크기를 기준으로 맞추는 보정값. */
  scale: number;
  /** 칸의 가로 ÷ 세로. 몸이 크게 움직이는 동작은 칸을 넓게 자른다. 적지 않으면 정사각형(1). */
  cellAspect?: number;
  /** 칸 아래에서 발 기준선까지의 여백(px). 칼이 발보다 아래로 내려오는 그림은 넓게 자른다. 적지 않으면 FOOT_MARGIN. */
  footMargin?: number;
}

export interface SpriteSheet<Name extends string> {
  /** 캐릭터의 월드 높이. 건물과 같은 단위다. */
  height: number;
  clips: Record<Name, SpriteClip>;
}

export type HeroClip = 'idle' | 'walk' | 'attack' | 'backIdle' | 'backWalk' | 'backAttack';

const lucien = (file: string) => `/assets/sprites/lucien/${file}.webp`;

export const LUCIEN: SpriteSheet<HeroClip> = {
  height: 2.0,
  clips: {
    // 앞모습은 모두 왼쪽 아래를, 뒷모습은 모두 오른쪽 위를 보고 그려져 있다.
    // 공격 그림은 얼굴, 몸, 칼이 같은 쪽을 향해야 한다(얼굴이 화면 정면을 보면 딴 곳을 보는 것처럼 보인다).
    idle: { url: lucien('idle'), faces: 'left', frames: 4, fps: 4.5, loop: true, scale: 1 },
    walk: { url: lucien('walk'), faces: 'left', frames: 6, fps: 9, loop: true, scale: 1 },
    attack: {
      url: lucien('attack'),
      faces: 'left',
      frames: 6,
      fps: 12,
      loop: false,
      scale: 0.9,
      cellAspect: 640 / CELL,
    },
    backIdle: { url: lucien('back-idle'), faces: 'right', frames: 4, fps: 4.5, loop: true, scale: 1.06 },
    backWalk: { url: lucien('back-walk'), faces: 'right', frames: 6, fps: 9, loop: true, scale: 1.06 },
    backAttack: {
      url: lucien('back-attack'),
      faces: 'right',
      frames: 6,
      fps: 12,
      loop: false,
      scale: 1.19,
      cellAspect: 680 / CELL,
    },
  },
};

/**
 * 비스듬한 탑뷰용 이름: 앞, 뒤, 왼쪽, 오른쪽 네 방향에 자세 세 가지.
 * 한 손에 무기를 든 캐릭터는 옆모습을 뒤집으면 무기 든 손이 바뀌므로 왼쪽과 오른쪽을 따로 둔다.
 */
export type CardinalClip =
  | 'frontIdle'
  | 'frontWalk'
  | 'frontAttack'
  | 'backIdle'
  | 'backWalk'
  | 'backAttack'
  | 'leftIdle'
  | 'leftWalk'
  | 'leftAttack'
  | 'rightIdle'
  | 'rightWalk'
  | 'rightAttack'
  | 'rightHurt'
  | 'leftRun'
  | 'rightRun'
  | DiagonalAttackClip
  | DiagonalMotionClip;

/** 대각선 네 방향 공격 그림의 이름(앞-오른쪽, 앞-왼쪽, 뒤-오른쪽, 뒤-왼쪽). 아이소메트릭 전투에서 바라보는 대각선에 맞춰 쓴다. */
export type DiagonalAttackClip = 'frAttack' | 'flAttack' | 'brAttack' | 'blAttack';

/**
 * 대각선 네 방향 기본 동작 그림의 이름. 대기(Idle), 걷기(Walk), 전투 대기(Ready), 달리기(Run), 대쉬(Dash).
 * 아이소메트릭 화면에서는 맵에서도 전투에서도 늘 대각선 쪽을 보고 선다.
 */
export type DiagonalMotionClip = `${Diagonal}${'Idle' | 'Walk' | 'Ready' | 'Run' | 'Dash'}`;

const MOTION_SUFFIX: Readonly<Record<BasicMotion, 'Idle' | 'Walk' | 'Ready' | 'Run' | 'Dash'>> = {
  idle: 'Idle',
  walk: 'Walk',
  ready: 'Ready',
  run: 'Run',
  dash: 'Dash',
};

/** 대각선과 동작에서 그 그림 이름을 만든다. */
export const diagonalMotionClip = (dir: Diagonal, motion: BasicMotion): DiagonalMotionClip =>
  `${dir}${MOTION_SUFFIX[motion]}`;

/** 대각선 방향과 그 공격 그림 이름. */
export const DIAGONAL_ATTACK: Readonly<Record<Diagonal, DiagonalAttackClip>> = {
  fr: 'frAttack',
  fl: 'flAttack',
  br: 'brAttack',
  bl: 'blAttack',
};

/**
 * 3D로 렌더한 키 포즈 띠를 대각선 네 방향 공격 그림으로 만든다. 어느 방향도 뒤집지 않는다(faces: 'center').
 * idleFigurePx는 그 인물의 기존 대기 그림(512px 칸)에서 머리 꼭대기~땅 높이, figurePx는 키 포즈 앞-오른쪽 첫 칸의 같은 높이다.
 * 둘을 맞춰 공격할 때 키가 튀지 않게 한다. 칸 크기와 발 자리는 띠마다 다르므로(덩치 큰 적은 칸이 크다) 띠의 cell을 따른다.
 */
function diagonalAttacks(
  strip: KeyPoseStrip,
  idleFigurePx: number,
  figurePx: number,
): Record<DiagonalAttackClip, SpriteClip> {
  const { w, h, footY } = strip.cell;
  const scale = idleFigurePx / CELL / (figurePx / h);
  const clip = (dir: Diagonal): SpriteClip => ({
    url: keyPoseUrl(strip, dir),
    faces: 'center',
    frames: strip.frames,
    fps: 12,
    loop: false,
    holds: strip.holds,
    impact: strip.impact,
    scale,
    cellAspect: w / h,
    footMargin: ((h - footY) / h) * CELL,
  });
  return Object.fromEntries(DIAGONALS.map((dir) => [DIAGONAL_ATTACK[dir], clip(dir)])) as Record<
    DiagonalAttackClip,
    SpriteClip
  >;
}

/**
 * 기본 동작 띠(keyPoses.ts의 BASIC_MOTIONS)를 대각선 네 방향 그림으로 만든다. 공격 키 포즈와 같은 렌더라
 * 크기 보정도 같은 값을 써서(idleFigurePx, figurePx는 diagonalAttacks와 같음) 동작이 바뀌어도 키가 튀지 않는다.
 */
function diagonalMotions(
  strips: Readonly<Record<BasicMotion, MotionStrip>>,
  idleFigurePx: number,
  figurePx: number,
): Record<DiagonalMotionClip, SpriteClip> {
  const entries: [DiagonalMotionClip, SpriteClip][] = [];
  for (const motion of Object.keys(strips) as BasicMotion[]) {
    const strip = strips[motion];
    const { w, h, footY } = strip.cell;
    for (const dir of DIAGONALS)
      entries.push([
        diagonalMotionClip(dir, motion),
        {
          url: motionUrl(strip, dir),
          faces: 'center',
          frames: strip.frames,
          fps: strip.fps,
          loop: strip.holds === undefined,
          ...(strip.holds && { holds: strip.holds }),
          ...(strip.launch !== undefined && { launch: strip.launch }),
          scale: idleFigurePx / CELL / (figurePx / h),
          cellAspect: w / h,
          footMargin: ((h - footY) / h) * CELL,
        },
      ]);
  }
  return Object.fromEntries(entries) as Record<DiagonalMotionClip, SpriteClip>;
}

const lucienTop = (file: string) => `/assets/sprites/lucien-top/${file}.webp`;

const walkLoop = { frames: 6, fps: 9, loop: true } as const;
const thrust = { frames: 6, fps: 12, loop: false } as const;
const breath = { frames: 4, fps: 4.5, loop: true } as const;
/**
 * 달리기 여섯 칸. 전투에서 적에게 달려들 때와 제자리로 돌아올 때 쓴다(걷는 속도의 2.4~3.2배).
 * 보폭이 걷기보다 커서 칸을 조금 빨리 넘겨야 발이 미끄러지지 않는다.
 */
const sprint = { frames: 6, fps: 14, loop: true } as const;
/** 맞아서 움찔했다가 다시 서는 네 칸. 짧아야 다음 동작을 늦추지 않는다. */
const wince = { frames: 4, fps: 10, loop: false } as const;

/**
 * 탑뷰용 리시엔(종이 오리기 화풍). 어느 방향에서나 칼은 오른손에 든다. 그래서 어떤 그림도 뒤집지 않는다.
 * 왼쪽을 볼 때는 칼 든 손이 몸 건너편에, 오른쪽을 볼 때는 화면 앞쪽에 온다.
 * scale은 방향과 자세가 바뀌어도 머리 크기와 키가 튀지 않도록 맞춘 값이다.
 * 키는 집의 문과 비슷해 보이도록 잡았다(문보다 한참 작으면 집이 지나치게 커 보인다).
 */
export const LUCIEN_CARDINAL: SpriteSheet<CardinalClip> = {
  height: 2.4,
  clips: {
    frontIdle: { url: lucienTop('front-idle'), faces: 'center', ...breath, scale: 1 },
    frontWalk: { url: lucienTop('front-walk'), faces: 'center', ...walkLoop, scale: 1.08 },
    frontAttack: {
      url: lucienTop('front-attack'),
      faces: 'center',
      ...thrust,
      scale: 1.23,
      footMargin: 120,
    },
    backIdle: { url: lucienTop('back-idle'), faces: 'center', ...breath, scale: 1 },
    backWalk: { url: lucienTop('back-walk'), faces: 'center', ...walkLoop, scale: 1.03 },
    backAttack: { url: lucienTop('back-attack'), faces: 'center', ...thrust, scale: 1.02 },
    leftIdle: { url: lucienTop('left-idle'), faces: 'left', ...breath, scale: 1 },
    leftWalk: { url: lucienTop('left-walk'), faces: 'left', ...walkLoop, scale: 0.96 },
    leftAttack: {
      url: lucienTop('left-attack'),
      faces: 'left',
      ...thrust,
      scale: 0.91,
      cellAspect: 680 / CELL,
    },
    rightIdle: { url: lucienTop('right-idle'), faces: 'right', ...breath, scale: 1 },
    rightWalk: { url: lucienTop('right-walk'), faces: 'right', ...walkLoop, scale: 1 },
    rightAttack: {
      url: lucienTop('right-attack'),
      faces: 'right',
      ...thrust,
      scale: 1,
      cellAspect: 680 / CELL,
    },
    rightHurt: { url: lucienTop('right-hurt'), faces: 'right', ...wince, scale: 1, cellAspect: 640 / CELL },
    leftRun: { url: lucienTop('left-run'), faces: 'left', ...sprint, scale: 0.893, cellAspect: 640 / CELL },
    rightRun: {
      url: lucienTop('right-run'),
      faces: 'right',
      ...sprint,
      scale: 0.893,
      cellAspect: 640 / CELL,
    },
    // 레이피어 찌르기 키 포즈 7장(대각선 네 방향). 대기 그림의 키(457px)에 맞춘다.
    ...diagonalAttacks(LUCIEN_THRUST_KEYS, 457, KEY_POSE_FIGURE_PX.lucien),
    // 대각선 기본 동작(대기·걷기·전투 대기·대쉬). 찌르기와 같은 크기로 맞춘다.
    ...diagonalMotions(BASIC_MOTIONS.lucien, 457, KEY_POSE_FIGURE_PX.lucien),
  },
};

/** 동료의 방향별 보정값. 띠마다 그려진 크기가 조금씩 달라 머리 크기와 키가 튀지 않게 맞춘다. */
type CardinalScales = Partial<Record<CardinalClip, number>>;

/**
 * 동료처럼 걷기는 네 방향, 공격은 오른쪽 하나만 그린 인물의 표.
 * 전투 대형에서 아군은 늘 오른쪽(적 쪽)을 보고 싸우므로 공격 그림은 오른쪽 것을 모든 방향에 쓴다.
 * 옆모습은 왼쪽과 오른쪽을 따로 그렸으므로 걷거나 서 있을 때 무기 든 손이 바뀌지 않는다.
 */
function companionSheet(
  folder: string,
  height: number,
  scales: CardinalScales,
  attackAspect: number,
  /** 달리기 그림(왼쪽·오른쪽)이 있는지. 달려들지 않는 원거리형은 없어서 걷기 그림을 쓴다. */
  runs: boolean,
  /** 방향마다 따로 렌더한 공격 그림. 있으면 오른쪽 그림 하나를 모든 방향에 쓰는 대신 이것을 쓴다. */
  attacks:
    Readonly<Record<'frontAttack' | 'backAttack' | 'leftAttack' | 'rightAttack', SpriteClip>> | undefined,
  /** 대각선 네 방향 공격 그림. 없으면 옆 공격 그림을 대각선에도 쓴다(앞쪽 대각선은 그 옆, 뒤쪽은 뒤 공격). */
  diagonal: Readonly<Record<DiagonalAttackClip, SpriteClip>> | undefined,
  /** 대각선 네 방향 기본 동작 그림(아이소메트릭 화면용). */
  motions: Readonly<Record<DiagonalMotionClip, SpriteClip>>,
): SpriteSheet<CardinalClip> {
  const file = (name: string) => `/assets/sprites/${folder}/${name}.webp`;
  const scale = (clip: CardinalClip) => scales[clip] ?? 1;
  const attack = (): SpriteClip => ({
    url: file('right-attack'),
    faces: 'right',
    ...thrust,
    scale: scale('rightAttack'),
    cellAspect: attackAspect,
  });
  return {
    height,
    clips: {
      frontIdle: { url: file('front-idle'), faces: 'center', ...breath, scale: scale('frontIdle') },
      frontWalk: { url: file('front-walk'), faces: 'center', ...walkLoop, scale: scale('frontWalk') },
      frontAttack: attacks?.frontAttack ?? attack(),
      backIdle: { url: file('back-idle'), faces: 'center', ...breath, scale: scale('backIdle') },
      backWalk: { url: file('back-walk'), faces: 'center', ...walkLoop, scale: scale('backWalk') },
      backAttack: attacks?.backAttack ?? attack(),
      leftIdle: { url: file('left-idle'), faces: 'left', ...breath, scale: scale('leftIdle') },
      leftWalk: { url: file('left-walk'), faces: 'left', ...walkLoop, scale: scale('leftWalk') },
      leftAttack: attacks?.leftAttack ?? attack(),
      rightIdle: { url: file('right-idle'), faces: 'right', ...breath, scale: scale('rightIdle') },
      rightWalk: { url: file('right-walk'), faces: 'right', ...walkLoop, scale: scale('rightWalk') },
      rightAttack: attacks?.rightAttack ?? attack(),
      leftRun: runs
        ? { url: file('left-run'), faces: 'left', ...sprint, scale: scale('leftRun'), cellAspect: 640 / CELL }
        : { url: file('left-walk'), faces: 'left', ...walkLoop, scale: scale('leftWalk') },
      rightRun: runs
        ? {
            url: file('right-run'),
            faces: 'right',
            ...sprint,
            scale: scale('rightRun'),
            cellAspect: 640 / CELL,
          }
        : { url: file('right-walk'), faces: 'right', ...walkLoop, scale: scale('rightWalk') },
      // 동료의 맞는 그림은 아직 없어 이 칸은 쓰이지 않는다(CardinalHero의 hasHurtArt가 false). 그림 표의 약속을 지키려 넣어 둔다.
      rightHurt: { url: file('right-idle'), faces: 'right', ...wince, scale: scale('rightIdle') },
      ...(diagonal ?? {
        frAttack: attacks?.rightAttack ?? attack(),
        flAttack: attacks?.leftAttack ?? attack(),
        brAttack: attacks?.backAttack ?? attack(),
        blAttack: attacks?.backAttack ?? attack(),
      }),
      ...motions,
    },
  };
}

/**
 * 볼프의 사선 베기(키 포즈 8장). 3D 모델 한 벌을 50도 위 대각선 네 방향에서 렌더해 방향마다 자세가 같다.
 * 부드럽게 잇지 않고 강한 자세에서 멈췄다가 끊어 넘어간다: 대기 → 들어 올림(무릎 굽힘) → 정점 →
 * 휘두름(40ms) → 임팩트(칼 1.12배, 이때 맞는다) → 팔로스루 → 회복 → 되돌아옴.
 * 칸은 896px 렌더를 640×776으로 자른 것이다. 땅(엉덩이 아래)은 칸 아래에서 251px 위,
 * 칼이 발보다 아래로 내려오므로 발 여백을 넓게 둔다. scale은 첫 칸(전투 대기)의 귀 끝~땅 높이를 기존 대기 그림과 맞춘 값이다.
 */
const WOLF_SLASH = {
  frames: 8,
  fps: 12,
  loop: false,
  holds: [0.08, 0.2, 0.1, 0.04, 0.13, 0.12, 0.15, 0.1],
  impact: 4,
  scale: 1.985,
  cellAspect: 640 / 776,
  footMargin: (251 / 776) * CELL,
} as const;
const wolfSlash = (view: string, faces: SpriteClip['faces']): SpriteClip => ({
  ...WOLF_SLASH,
  url: `/assets/sprites/wolf/slash-${view}.webp`,
  faces,
});

/** 볼프. 대검은 걸을 때 등에 메고, 공격할 때만 뽑는다. 리시엔보다 조금 크다. */
export const WOLF_CARDINAL: SpriteSheet<CardinalClip> = companionSheet(
  'wolf',
  2.6,
  { rightAttack: 1.09, leftRun: 0.95, rightRun: 0.964 },
  768 / CELL,
  true,
  {
    // 오른쪽(적 쪽)은 앞-오른쪽 대각선, 왼쪽은 앞-왼쪽, 앞은 앞-오른쪽, 뒤는 뒤-오른쪽 그림이다. 어느 것도 뒤집지 않는다.
    rightAttack: wolfSlash('fr', 'right'),
    leftAttack: wolfSlash('fl', 'left'),
    frontAttack: wolfSlash('fr', 'center'),
    backAttack: wolfSlash('br', 'center'),
  },
  // 아이소메트릭 전투에서는 바라보는 대각선의 그림을 그대로 쓴다. 대기 그림의 키(456px)에 맞춘다.
  diagonalAttacks(WOLF_SLASH_KEYS, 456, KEY_POSE_FIGURE_PX.wolf),
  diagonalMotions(BASIC_MOTIONS.wolf, 456, KEY_POSE_FIGURE_PX.wolf),
);

/** 에다(종이 오리기). 지팡이는 어느 방향에서나 오른손에 든다. 리시엔보다 조금 작다. */
export const EDDA_CARDINAL: SpriteSheet<CardinalClip> = companionSheet(
  'eda',
  2.2,
  {},
  768 / CELL,
  false,
  undefined,
  // 지팡이 발사 키 포즈 6장(대각선 네 방향). 대기 그림의 키(454px)에 맞춘다.
  diagonalAttacks(EDA_CAST_KEYS, 454, KEY_POSE_FIGURE_PX.eda),
  diagonalMotions(BASIC_MOTIONS.eda, 454, KEY_POSE_FIGURE_PX.eda),
);

/** 방향 없이 자세마다 그림 하나를 쓰는 인물(적, 대장장이)의 그림 이름. 기본 자세에 달리기를 더한다. */
export type FigureClip = Pose | 'run' | DiagonalAttackClip | DiagonalMotionClip;

/**
 * 적의 키 포즈 공격 띠 첫 칸(앞-오른쪽)의 머리 꼭대기~땅 높이(px)와, 기존 대기 그림(512px 칸)의 같은 높이.
 * 균열의 잔향은 떠 있어서 땅 대신 칸의 발 자리까지 잰다.
 */
const FOE_FIGURE_PX = {
  sentinel: { idle: 430, key: 395 },
  warden: { idle: 452, key: 430 },
  echo: { idle: 447, key: 412 },
  bellkeeper: { idle: 446, key: 533 },
} as const;

type FoeKind = keyof typeof FOE_ATTACK_KEYS;

/**
 * 적은 왼쪽(아군 쪽)을 보는 그림 하나씩만 그린다. 오른쪽으로 걸을 때는 뒤집는다.
 * 기계와 유령이라 무기를 든 손이 없어서 뒤집어도 어색하지 않다.
 * 대각선으로 마주 선 전투에서는 바라보는 대각선의 3D 키 포즈 공격 띠를 쓴다(뒤집지 않음).
 */
function foeSheet(
  folder: FoeKind,
  height: number,
  scales: Partial<Record<FigureClip, number>>,
  attackAspect: number,
  runAspect = 1,
): SpriteSheet<FigureClip> {
  const file = (name: string) => `/assets/sprites/${folder}/${name}.webp`;
  return {
    height,
    clips: {
      idle: { url: file('idle'), faces: 'left', ...breath, scale: scales.idle ?? 1 },
      walk: { url: file('walk'), faces: 'left', ...walkLoop, scale: scales.walk ?? 1 },
      attack: {
        url: file('attack'),
        faces: 'left',
        ...thrust,
        scale: scales.attack ?? 1,
        cellAspect: attackAspect,
      },
      // 적에게 달려들 때의 빠른 이동. 걷기처럼 왼쪽을 보고 그렸고 오른쪽으로 돌아갈 때는 뒤집는다.
      run: { url: file('run'), faces: 'left', ...sprint, scale: scales.run ?? 1, cellAspect: runAspect },
      ...diagonalAttacks(FOE_ATTACK_KEYS[folder], FOE_FIGURE_PX[folder].idle, FOE_FIGURE_PX[folder].key),
      // 아이소메트릭 대형의 기본 동작(대기·걷기·전투 대기·대쉬). 공격 띠와 같은 렌더라 크기 보정도 같다.
      ...diagonalMotions(FOE_MOTIONS[folder], FOE_FIGURE_PX[folder].idle, FOE_FIGURE_PX[folder].key),
    },
  };
}

/** 폭주한 파수기. 몸이 넓적한 보일러 같은 기계라 키에 비해 폭이 크다. */
export const SENTINEL: SpriteSheet<FigureClip> = foeSheet(
  'sentinel',
  2.9,
  { walk: 0.955, attack: 1.057, run: 1.115 },
  640 / CELL,
  640 / CELL,
);

/** 균열의 잔향. 다리 없이 떠다니는 유령이다. */
export const RIFT_ECHO: SpriteSheet<FigureClip> = foeSheet(
  'echo',
  2.3,
  { walk: 0.97, run: 1.16 },
  680 / CELL,
  768 / CELL,
);

/**
 * 재의 종지기(보스). 금 간 청동 종을 머리에 쓴 거구로, 일행 누구보다 크다.
 * 공격 그림은 철퇴를 머리 위로 든 칸이 가장 커서 몸이 작게 잘렸으므로 그만큼 키운다.
 */
export const BELLKEEPER: SpriteSheet<FigureClip> = foeSheet(
  'bellkeeper',
  3.9,
  { walk: 1.01, attack: 1.18, run: 1.083 },
  768 / CELL,
  640 / CELL,
);

/** 혈정석 파수기. 폭주한 파수기의 자매 기계로, 혈정석 결정이 돋아 있고 붉은 창날로 찌른다. */
export const BLOOD_WARDEN: SpriteSheet<FigureClip> = foeSheet(
  'warden',
  3.0,
  { walk: 1.015, attack: 1.08, run: 1.27 },
  768 / CELL,
  640 / CELL,
);

/**
 * 마을 사람(NPC) 3D 대기 띠. 동료 기본 동작과 같은 모델 방식·카메라·화소 크기로 렌더해 칸(640×776, 발밑 525)도 같다.
 * 파일: /assets/sprites/npc-<who>/<idle|strike>-<fr|fl|br|bl>.webp. 대기는 8장, 그레타 망치질은 6장(3번 칸이 모루를 친다).
 */
const NPC_CELL = { w: 640, h: 776, footY: 525 } as const;
/** 리시엔 대기 첫 칸의 머리 꼭대기 y(같은 칸 기준). 키를 리시엔과 같은 화소 축척으로 잰다. */
const LUCIEN_IDLE_TOP = 191;

/** 동료 띠 한 칸의 월드 높이. 리시엔 대기 그림과 같은 값이라, NPC도 같은 화소가 같은 크기로 보인다. */
function companionCellWorld(): number {
  const idle = LUCIEN_CARDINAL.clips[diagonalMotionClip('fr', 'idle')];
  return LUCIEN_CARDINAL.height * (CELL / FIGURE_HEIGHT) * idle.scale;
}

/** 그레타 망치질: 들기 전 → 들기 → 정점 → 내려치기(타격) → 반동 → 회복. */
const NPC_STRIKE = { frames: 6, holds: [0.15, 0.14, 0.09, 0.07, 0.14, 0.15], impact: 3 } as const;

/**
 * NPC 그림 표. topY는 대기 앞-오른쪽 첫 칸의 머리 꼭대기 y다. 키(height)를 리시엔과 같은 비율로 정하고,
 * 칸 크기는 동료와 같게 맞춘다. 걷지 않으므로 걷기·달리기 칸에도 대기 그림을 넣는다.
 * 어느 쪽을 보든 그 대각선의 그림을 쓰고, 뒤집지 않는다.
 */
function npcSheet(who: string, topY: number, strike = false): SpriteSheet<FigureClip> {
  const height = (LUCIEN_CARDINAL.height * (NPC_CELL.footY - topY)) / (NPC_CELL.footY - LUCIEN_IDLE_TOP);
  const scale = companionCellWorld() / (height * (CELL / FIGURE_HEIGHT));
  const frame = {
    faces: 'center',
    scale,
    cellAspect: NPC_CELL.w / NPC_CELL.h,
    footMargin: ((NPC_CELL.h - NPC_CELL.footY) / NPC_CELL.h) * CELL,
  } as const;
  const idle = (dir: Diagonal): SpriteClip => ({
    url: `/assets/sprites/npc-${who}/idle-${dir}.webp`,
    frames: 8,
    fps: IDLE_FPS,
    loop: true,
    ...frame,
  });
  const hit = (dir: Diagonal): SpriteClip =>
    strike
      ? {
          url: `/assets/sprites/npc-${who}/strike-${dir}.webp`,
          fps: 12,
          loop: false,
          ...NPC_STRIKE,
          ...frame,
        }
      : idle(dir);
  const motions: BasicMotion[] = ['idle', 'walk', 'ready', 'run', 'dash'];
  return {
    height,
    clips: {
      idle: idle('fr'),
      walk: idle('fr'),
      run: idle('fr'),
      attack: hit('fr'),
      ...(Object.fromEntries(DIAGONALS.map((dir) => [DIAGONAL_ATTACK[dir], hit(dir)])) as Record<
        DiagonalAttackClip,
        SpriteClip
      >),
      ...(Object.fromEntries(
        DIAGONALS.flatMap((dir) => motions.map((motion) => [diagonalMotionClip(dir, motion), idle(dir)])),
      ) as Record<DiagonalMotionClip, SpriteClip>),
    },
  };
}

/** 기록관 오린, 대장장이 그레타, 여관 주인 마르타, 상인 헨릭, 방앗간 소녀 니나, 종지기 토비아스. */
export const NPC_SHEETS = {
  orin: npcSheet('orin', 187),
  greta: npcSheet('greta', 215, true),
  marta: npcSheet('marta', 182),
  henrik: npcSheet('henrik', 181),
  nina: npcSheet('nina', 206),
  tobias: npcSheet('tobias', 174),
} as const;
