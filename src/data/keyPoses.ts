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
export const KEY_POSE_FIGURE_PX = { wolf: 348, lucien: 320, eda: 317 } as const;

export type Diagonal = 'fr' | 'fl' | 'br' | 'bl';
export const DIAGONALS: readonly Diagonal[] = ['fr', 'fl', 'br', 'bl'];

export interface KeyPoseStrip {
  /** 파일 이름 앞부분. 방향은 `-${Diagonal}.webp`로 붙는다. */
  base: string;
  frames: number;
  holds: readonly number[];
  impact: number;
}

/** 볼프 사선 베기 8장: 대기 → 들어 올림 → 정점 → 휘두름 → 임팩트 → 팔로스루 → 회복 → 되돌아옴. */
export const WOLF_SLASH_KEYS: KeyPoseStrip = {
  base: '/assets/sprites/wolf/slash',
  frames: 8,
  holds: [0.08, 0.2, 0.1, 0.04, 0.13, 0.12, 0.15, 0.1],
  impact: 4,
};

/** 리시엔 레이피어 찌르기 7장: 전투 대기 → 당김 → 팔 먼저 → 찌름(맞음) → 뻗은 채 → 회복 → 대기로. */
export const LUCIEN_THRUST_KEYS: KeyPoseStrip = {
  base: '/assets/sprites/lucien/thrust',
  frames: 7,
  holds: [0.06, 0.12, 0.04, 0.1, 0.08, 0.12, 0.08],
  impact: 3,
};

/** 에다 지팡이 발사 6장: 전투 대기 → 모으기 → 내밀기 → 발사(맞음) → 반동 → 복귀. */
export const EDA_CAST_KEYS: KeyPoseStrip = {
  base: '/assets/sprites/eda/cast',
  frames: 6,
  holds: [0.06, 0.3, 0.08, 0.1, 0.12, 0.12],
  impact: 3,
};

export const keyPoseUrl = (strip: KeyPoseStrip, dir: Diagonal): string => `${strip.base}-${dir}.webp`;
