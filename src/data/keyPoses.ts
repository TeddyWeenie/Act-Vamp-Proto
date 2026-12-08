import { CELL } from './spriteCell';

/**
 * 3D 모델을 50도 위 대각선 네 방향(앞-오른쪽 fr, 앞-왼쪽 fl, 뒤-오른쪽 br, 뒤-왼쪽 bl)에서 렌더한
 * 공격 키 포즈 띠의 시간표. 세 사람 모두 같은 카메라·같은 화소 크기로 렌더해 896px 그림을
 * 같은 상자(128,60)-(768,836)로 잘랐다. 그래서 칸 크기와 발 여백이 모두 같다.
 * 그림은 어느 방향도 뒤집지 않는다(한 손 무기라 좌우가 다르다).
 *
 * 파일: /assets/sprites/<who>/<action>-<fr|fl|br|bl>.webp (칸 640×776, 가로로 이어 붙임)
 * holds는 칸마다 머무는 초, impact는 맞는 칸(0부터)이다. 볼프 띠는 sprites.ts의 WOLF_SLASH와 같다.
 */
export const KEY_POSE_CELL = {
  cellAspect: 640 / 776,
  /** 땅(발밑)은 칸 아래에서 251px 위. 무기가 발보다 아래로 내려오므로 여백이 넓다. */
  footMargin: (251 / 776) * CELL,
} as const;

/** 앞-오른쪽 첫 칸(전투 대기)의 머리 꼭대기~땅 높이(px, 776px 칸 기준). 같은 화소 크기라 서로 견줄 수 있다. */
export const KEY_POSE_FIGURE_PX = { wolf: 348, lucien: 324, eda: 317 } as const;

export type Diagonal = 'fr' | 'fl' | 'br' | 'bl';
export const DIAGONALS: readonly Diagonal[] = ['fr', 'fl', 'br', 'bl'];

/** 띠 한 칸의 크기와 땅(발밑) 자리. 렌더 화소 크기는 모두 같아서 칸이 크면 몸도 그만큼 크다. */
export interface KeyPoseCellBox {
  /** 칸 너비·높이(px). */
  w: number;
  h: number;
  /** 칸 위에서 땅(발밑 가운데)까지(px). 가로 자리는 늘 칸 가운데(w/2)다. */
  footY: number;
}

/** 동료 셋과 폭주한 파수기·균열의 잔향이 쓰는 기본 칸(896px 렌더를 (128,60)-(768,836)으로 자름). */
const COMPANION_CELL: KeyPoseCellBox = { w: 640, h: 776, footY: 525 };

export interface KeyPoseStrip {
  /** 파일 이름 앞부분. 방향은 `-${Diagonal}.webp`로 붙는다. */
  base: string;
  cell: KeyPoseCellBox;
  frames: number;
  holds: readonly number[];
  impact: number;
}

/** 볼프 사선 베기 8장: 대기 → 들어 올림 → 정점 → 휘두름 → 임팩트 → 팔로스루 → 회복 → 되돌아옴. */
export const WOLF_SLASH_KEYS: KeyPoseStrip = {
  base: '/assets/sprites/wolf/slash',
  cell: COMPANION_CELL,
  frames: 8,
  holds: [0.08, 0.2, 0.1, 0.04, 0.13, 0.12, 0.15, 0.1],
  impact: 4,
};

/** 리시엔 레이피어 찌르기 7장: 전투 대기 → 당김 → 팔 먼저 → 찌름(맞음) → 뻗은 채 → 회복 → 대기로. */
export const LUCIEN_THRUST_KEYS: KeyPoseStrip = {
  base: '/assets/sprites/lucien/thrust',
  cell: COMPANION_CELL,
  frames: 7,
  holds: [0.06, 0.12, 0.04, 0.1, 0.08, 0.12, 0.08],
  impact: 3,
};

/** 에다 지팡이 발사 6장: 전투 대기 → 모으기 → 내밀기 → 발사(맞음) → 반동 → 복귀. */
export const EDA_CAST_KEYS: KeyPoseStrip = {
  base: '/assets/sprites/eda/cast',
  cell: COMPANION_CELL,
  frames: 6,
  holds: [0.06, 0.3, 0.08, 0.1, 0.12, 0.12],
  impact: 3,
};

/**
 * 적 공격 띠. 머리 붙이기 없이 몸 전체를 3D로 렌더했고, 카메라·화소 크기는 동료와 같다.
 * 덩치가 커서 칸이 넓거나(혈정석 파수기, 균열의 잔향) 칸과 렌더를 함께 1.8배 키웠다(재의 종지기).
 */
/** 폭주한 파수기 주먹 6장. 넷째 칸(3)이 맞는 칸. */
export const SENTINEL_ATTACK_KEYS: KeyPoseStrip = {
  base: '/assets/sprites/sentinel/attack',
  cell: COMPANION_CELL,
  frames: 6,
  holds: [0.08, 0.16, 0.04, 0.1, 0.08, 0.14],
  impact: 3,
};

/** 혈정석 파수기 창 찌르기 7장. 창이 길어 칸이 넓다. */
export const WARDEN_ATTACK_KEYS: KeyPoseStrip = {
  base: '/assets/sprites/warden/attack',
  cell: { w: 768, h: 776, footY: 585 },
  frames: 7,
  holds: [0.06, 0.14, 0.04, 0.1, 0.08, 0.12, 0.08],
  impact: 3,
};

/** 균열의 잔향 공격 6장. 팔이 옆으로 뻗어 칸이 조금 넓다. */
export const ECHO_ATTACK_KEYS: KeyPoseStrip = {
  base: '/assets/sprites/echo/attack',
  cell: { w: 680, h: 776, footY: 525 },
  frames: 6,
  holds: [0.08, 0.16, 0.04, 0.1, 0.08, 0.14],
  impact: 3,
};

/** 재의 종지기(보스) 철퇴 7장. 칸과 렌더를 1.8배로 키웠다(화소 크기는 같음). */
export const BELLKEEPER_ATTACK_KEYS: KeyPoseStrip = {
  base: '/assets/sprites/bellkeeper/attack',
  cell: { w: 1120, h: 1248, footY: 861 },
  frames: 7,
  holds: [0.1, 0.2, 0.08, 0.1, 0.12, 0.12, 0.1],
  impact: 3,
};

export const FOE_ATTACK_KEYS = {
  sentinel: SENTINEL_ATTACK_KEYS,
  warden: WARDEN_ATTACK_KEYS,
  echo: ECHO_ATTACK_KEYS,
  bellkeeper: BELLKEEPER_ATTACK_KEYS,
} as const;

export const keyPoseUrl = (strip: KeyPoseStrip, dir: Diagonal): string => `${strip.base}-${dir}.webp`;

/**
 * 기본 동작 띠(대기, 걷기, 전투 대기, 대쉬). 공격 키 포즈와 같은 3D 모델·카메라·화소 크기로 대각선 네 방향을 렌더해
 * 칸(640×776, 발밑 525)도 같다. 대기·걷기는 한 주기를 8장으로 뽑아 제자리에서 되풀이하고, 대쉬는 한 번에 튀어 나가는 키 포즈 5장이며,
 * 전투 대기는 공격 첫 칸 자세에 숨쉬기만 얹은 6장이라 공격으로 넘어갈 때 튀지 않는다.
 * 맵(대기·걷기)에서 리시엔은 레이피어를 왼쪽 허리에 차고 빈손이고, 볼프는 대검을 등에 멘다.
 * 파일: /assets/sprites/<who>/<idle|walk|combat-idle|run|dash>-<fr|fl|br|bl>.webp
 */
export type BasicMotion = 'idle' | 'walk' | 'ready' | 'run' | 'dash';

export interface MotionStrip {
  /** 파일 이름 앞부분. 방향은 `-${Diagonal}.webp`로 붙는다. */
  base: string;
  cell: KeyPoseCellBox;
  frames: number;
  fps: number;
  /** 칸마다 머무는 초. 있으면 한 번만 재생하고 마지막 칸에서 멈춘다(대쉬). */
  holds?: readonly number[];
  /** 몸이 땅을 떠나 나는 칸(0부터). 이 칸이 뜰 때까지 제자리에서 힘을 모은다. */
  launch?: number;
}

const motion = (who: string, file: string, frames: number, fps: number): MotionStrip => ({
  base: `/assets/sprites/${who}/${file}`,
  cell: COMPANION_CELL,
  frames,
  fps,
});

/**
 * 동작별 칸 수와 빠르기. 걷기는 12fps(칸당 83ms)로 렌더한 한 주기다. 대쉬는 달리기가 아니라 한 번에 튀어 나가는 키 포즈다(dashKeys).
 * 대기는 3초짜리 숨쉬기를 8장으로 뽑아서 12fps로 넘기면 네 배쯤 빠르므로 천천히 넘긴다. 전투 대기는 칸당 150ms다.
 */
export const IDLE_FPS = 4;
const READY_FPS = 1 / 0.15;
const STEP_FPS = 12;
/** 공격하고 제자리로 뛰어 돌아오는 달리기. 걸음을 잘게 빨리 놀려(다다다) 걷기보다 빠르게 넘긴다. */
const RUN_FPS = 16;

/**
 * 대쉬 키 포즈 5장: 전투 대기 → 웅크림 → 뒷발 박차기 → 몸 뻗기 → 날기. 제자리에서 렌더했고(앞으로 기울기만),
 * 넷째 칸까지 한 번 재생한 뒤 날기 칸(4)에 멈춘 채 대상까지 날아가고, 닿으면 공격 첫 칸으로 이어진다.
 * 첫 칸은 공격 첫 칸과 같은 그림이다. 리시엔과 볼프는 몸 자세 표가 같다.
 */
const dashKeys = (who: string): MotionStrip => ({
  ...motion(who, 'dash', 5, STEP_FPS),
  holds: [0.08, 0.14, 0.07, 0.06, 0.1],
  launch: 4,
});

const companionMotions = (who: string, dash: boolean): Readonly<Record<BasicMotion, MotionStrip>> => ({
  idle: motion(who, 'idle', 8, IDLE_FPS),
  walk: motion(who, 'walk', 8, STEP_FPS),
  ready: motion(who, 'combat-idle', 6, READY_FPS),
  // 원거리형(에다)은 달려들지 않아 달리기·대쉬 그림이 없다. 빨리 움직여야 할 때도 걷기 그림을 쓴다.
  // 달리기는 Tripo run 한 주기 8장(팔과 무기는 전투 대기 자세로 고정)이다. 처음엔 대쉬로 썼던 띠다.
  run: dash ? motion(who, 'run', 8, RUN_FPS) : motion(who, 'walk', 8, STEP_FPS),
  dash: dash ? dashKeys(who) : motion(who, 'walk', 8, STEP_FPS),
});

export const BASIC_MOTIONS = {
  lucien: companionMotions('lucien', true),
  wolf: companionMotions('wolf', true),
  eda: companionMotions('eda', false),
} as const;

export const motionUrl = (strip: MotionStrip, dir: Diagonal): string => `${strip.base}-${dir}.webp`;

/**
 * 적 기본 동작 띠(2026-12-08). 공격 띠와 같은 렌더 설정(공격 첫 칸을 다시 렌더해 화소 차 0으로 맞춤)·같은 잘라내기 상자라
 * 칸 크기와 발밑 자리가 그 적의 공격 띠와 같다. 적은 머리 붙이기 없이 몸 전체가 3D다.
 * 대기·걷기 8장(12fps로 렌더, 대기는 동료처럼 천천히 넘긴다), 전투 대기 6장(첫 칸 = 공격 첫 칸), 대쉬는 동료와 같은 키 포즈 5장이다.
 * 달리기 그림은 없어서 공격하고 돌아올 때는 걷기 띠를 빨리 넘긴다.
 * 균열의 잔향은 뼈대가 없어 몸 전체가 둥실 떠서 움직이고, 재의 종지기는 보폭이 짧고 무겁게 디딘다.
 */
const foeMotions = (who: keyof typeof FOE_ATTACK_KEYS): Readonly<Record<BasicMotion, MotionStrip>> => {
  const cell = FOE_ATTACK_KEYS[who].cell;
  const strip = (file: string, frames: number, fps: number): MotionStrip => ({
    ...motion(who, file, frames, fps),
    cell,
  });
  return {
    idle: strip('idle', 8, IDLE_FPS),
    walk: strip('walk', 8, STEP_FPS),
    ready: strip('combat-idle', 6, READY_FPS),
    run: strip('walk', 8, RUN_FPS),
    dash: { ...strip('dash', 5, STEP_FPS), holds: [0.08, 0.14, 0.07, 0.06, 0.1], launch: 4 },
  };
};

export const FOE_MOTIONS = {
  sentinel: foeMotions('sentinel'),
  warden: foeMotions('warden'),
  echo: foeMotions('echo'),
  bellkeeper: foeMotions('bellkeeper'),
} as const;
