import type { CharacterBody } from '../game/entities/Character';
import type { RoomSpec } from '../game/entities/Room';
import type { Vec2 } from '../game/logic/view';
import { NPC_SHEETS } from './sprites';
import { FORGE_SITE, type PropPlacement } from './town';

/**
 * 룬 대장간 안팎의 배치: 방의 크기와 그림, 소품, 대장장이, 드나드는 문의 자리.
 * 방은 마을에서 멀리 떨어진 곳(z −80 부근)에 따로 세운다. 마을 바닥이 닿지 않아 방 둘레는 어둡다.
 */

/** 대장간 방. 가운데에서 가로 14, 세로 9. 안쪽 벽 앞 0.9는 비워 캐릭터가 벽에 붙지 않게 한다. */
export const FORGE_ROOM: RoomSpec = {
  centre: { x: 0, z: -80 },
  width: 14,
  depth: 9,
  wallHeight: 6,
  floor: '/assets/textures/forge-floor.webp',
  floorTile: 7,
  wall: '/assets/textures/forge-wall.webp',
  wallGap: 0.9,
};

const prop = (
  name: string,
  x: number,
  z: number,
  height: number,
  block: { width: number; depth: number },
): PropPlacement => ({
  image: `/assets/props/forge/${name}.webp`,
  x,
  z,
  height,
  block,
  // 방 안은 빛이 위에서 고르게 떨어지므로 그림자를 둥글게 깐다. 네모난 그림자는 바닥 위에 뜬 상자처럼 보였다.
  shadow: { width: block.width, depth: block.depth * 1.3, height: height * 0.35, round: true },
});

/**
 * 방 안의 소품. 화로와 무기 걸이는 안쪽 벽에 붙이고, 모루는 대장장이 앞에 둔다.
 * 캐릭터가 머리가 큰 2.5등신이라 실제 비율보다 소품을 크게 잡는다. 모루가 대장장이 허리께에 온다.
 */
export const FORGE_PROPS: readonly PropPlacement[] = [
  prop('hearth', -4.2, -83.1, 4.1, { width: 3.9, depth: 1.4 }),
  prop('barrel', -1.3, -82.5, 1.9, { width: 1.4, depth: 0.9 }),
  prop('rack', 4.3, -83.3, 3.1, { width: 3.2, depth: 0.6 }),
  prop('bench', -4.6, -78.8, 2.1, { width: 2.9, depth: 1.1 }),
  prop('grindstone', 4.7, -79.0, 2.3, { width: 2.3, depth: 1.0 }),
  prop('anvil', 1.0, -80.9, 1.7, { width: 1.5, depth: 0.8 }),
];

/** 대장장이 그레타. 모루 뒤에 서서 손님을 맞는다. */
export const SMITH_SPOT: {
  readonly start: Vec2;
  readonly body: CharacterBody;
  readonly talkRadius: number;
  readonly prompt: string;
} = {
  start: { x: 1.0, z: -82.1 },
  body: { speed: 0, radius: 0.5, height: NPC_SHEETS.greta.height },
  talkRadius: 2.9,
  prompt: '대장장이 그레타와 이야기하기',
};

/** 방을 비출 때 카메라가 머무는 곳. 안쪽 벽과 문간이 함께 화면에 들어온다. */
export const FORGE_VIEW: Vec2 = { x: 0, z: -80.4 };

/**
 * 마을 쪽 대장간 문. 두 단 계단의 윗단(문간 바로 앞)에 올라서면 들어간다.
 * 애니 셀 대장간 모형(2026-12-08)은 계단이 z −4.3에서 −4.7이 아랫단(높이 0.46), −4.7에서 −5.0이 윗단(0.8)이고
 * 문간은 −5.0 안쪽이다(모형 정점으로 재었다). 나올 때는 계단 아래에 내려서므로 다시 들어가는 자리에 걸리지 않는다.
 */
export const FORGE_DOOR: {
  readonly centre: Vec2;
  readonly radius: number;
  readonly hero: Vec2;
  readonly companions: readonly Vec2[];
} = {
  centre: { x: FORGE_SITE.x, z: -5.0 },
  radius: 0.4,
  hero: { x: FORGE_SITE.x, z: -2.3 },
  companions: [
    { x: FORGE_SITE.x - 1.3, z: -1.5 },
    { x: FORGE_SITE.x + 1.3, z: -1.5 },
  ],
};

/** 방의 문간(앞쪽 가운데). 여기까지 내려오면 마을로 나간다. */
export const FORGE_EXIT: { readonly centre: Vec2; readonly radius: number } = {
  centre: { x: 0, z: -75.6 },
  radius: 0.9,
};

/** 들어온 뒤 주인공이 서는 자리와 동료가 서는 자리(주인공 좌우 뒤). */
export const FORGE_INSIDE: { readonly hero: Vec2; readonly companions: readonly Vec2[] } = {
  hero: { x: 0, z: -77.4 },
  companions: [
    { x: -1.3, z: -76.6 },
    { x: 1.3, z: -76.6 },
  ],
};
