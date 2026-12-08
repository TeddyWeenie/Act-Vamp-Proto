import type { Reach } from '../game/battle/StrikeStyle';
import type { CharacterBody } from '../game/entities/Character';
import type { PropSite } from '../game/entities/Prop';
import type { Vec2 } from '../game/logic/view';
import {
  BELLKEEPER,
  BLOOD_WARDEN,
  EDDA_CARDINAL,
  NPC_SHEETS,
  RIFT_ECHO,
  SENTINEL,
  WOLF_CARDINAL,
  type CardinalClip,
  type FigureClip,
  type SpriteSheet,
} from './sprites';

/**
 * 제1장 첫 전투까지의 무대 배치: 누가 어디에 서 있고, 어디에 다가가면 무슨 일이 일어나는지.
 * 누가 어떤 그림을 쓰는지도 여기서 정한다(그림 파일과 동작 표는 data/sprites.ts).
 * 좌표는 광장(data/town.ts의 TOWN_ISO, 비교용 탑뷰는 TOWN_TOP) 기준이다. 두 배치는 북쪽 줄과 광장 자리가 같다.
 */

/** 제자리에 서 있는 마을 사람: 4방향 대기 그림과 발밑 자리. */
export interface NpcSpec {
  readonly sheet: SpriteSheet<FigureClip>;
  readonly site: PropSite;
}

/** 서 있기만 하는 사람이나 물건. */
export interface FixtureSpec {
  /** 세워 놓을 그림 한 장. 아랫변이 땅에 닿는다. */
  readonly image: string;
  /** 그림의 월드 높이. */
  readonly height: number;
  readonly site: PropSite;
}

/** 걸어 다니는 인물. */
export interface ActorSpec<Clip extends string> {
  /** 전투 수치와 짝짓는 이름. 아군은 HERO_SPECS의 id, 적은 전투의 적 id와 같다. */
  readonly id: string;
  readonly sheet: SpriteSheet<Clip>;
  readonly body: CharacterBody;
  readonly start: Vec2;
  /** 전투에서 공격하는 방식. close는 달려가서 때리고, far는 제자리에서 쏜다. */
  readonly reach: Reach;
}

/** 리시엔은 레이피어로 찌르는 근접형이다. */
export const HERO_REACH: Reach = 'close';

/** 동료는 주인공처럼 네 방향 그림을 쓴다. */
export interface CompanionSpec extends ActorSpec<CardinalClip> {
  /** 주인공을 따라 걸을 때 뒤처지는 거리. */
  readonly lag: number;
}

/** 광장 서쪽에 서 있는 기록관. */
export const ORIN: NpcSpec & { readonly talkRadius: number; readonly prompt: string } = {
  sheet: NPC_SHEETS.orin,
  site: {
    x: -3.6,
    z: -2.6,
    block: { width: 0.9, depth: 0.5 },
    shadow: { width: 0.9, depth: 0.5, height: 1.5, round: true },
  },
  talkRadius: 2.4,
  prompt: '기록관 오린과 이야기하기',
};

/** 광장 동쪽의 동력로. 성문과 함께 2단계에서 제자리를 잡는다. */
export const REACTOR: FixtureSpec = {
  image: '/assets/props/reactor.webp',
  height: 4.4,
  site: {
    x: 12.8,
    z: -4.8,
    block: { width: 3.2, depth: 1.4 },
    shadow: { width: 3.2, depth: 1.4, height: 3.2 },
  },
};

/** 주인공과 함께 다니는 동료. 처음에는 오린 곁에 서 있다가, 첫 선택 뒤부터 따라 걷는다. */
export const COMPANIONS: readonly CompanionSpec[] = [
  {
    id: 'wolf',
    sheet: WOLF_CARDINAL,
    body: { speed: 4.1, radius: 0.45, height: WOLF_CARDINAL.height },
    start: { x: -5.9, z: -0.5 },
    reach: 'close',
    lag: 1.7,
  },
  {
    id: 'human',
    sheet: EDDA_CARDINAL,
    body: { speed: 4.1, radius: 0.42, height: EDDA_CARDINAL.height },
    start: { x: -1.9, z: -3.0 },
    reach: 'far',
    lag: 3.1,
  },
];

/** 동력로 앞을 지키는 적. 첫 선택 뒤에 나타나고, 가까이 가면 싸움이 붙는다. */
/** 적은 왼쪽을 보는 그림 하나로 서고 걷고 친다. */
export const SENTINELS: readonly ActorSpec<FigureClip>[] = [
  {
    id: 'e0',
    sheet: SENTINEL,
    body: { speed: 4.4, radius: 0.55, height: SENTINEL.height },
    start: { x: 9.2, z: -1.2 },
    reach: 'close',
  },
  {
    id: 'e1',
    sheet: RIFT_ECHO,
    body: { speed: 4.8, radius: 0.45, height: RIFT_ECHO.height },
    start: { x: 10.8, z: -2.0 },
    reach: 'close',
  },
];

/**
 * 동력로 핵심부의 보스전에 나오는 적. 첫 승리 뒤 동력로에 들어가면 봉인 안에서 깨어난다.
 * 보스는 철퇴로 내려치는 근접형이라 아군 쪽으로 걸어 나와 때린다.
 */
export const CORE_GUARDS: readonly ActorSpec<FigureClip>[] = [
  {
    id: 'e0',
    sheet: BELLKEEPER,
    body: { speed: 3.6, radius: 0.85, height: BELLKEEPER.height },
    start: { x: 5.35, z: -0.55 },
    reach: 'close',
  },
  {
    id: 'e1',
    sheet: BLOOD_WARDEN,
    body: { speed: 4.6, radius: 0.5, height: BLOOD_WARDEN.height },
    start: { x: 7.55, z: 1.65 },
    reach: 'close',
  },
];

/**
 * 핵심부에 들어설 때 일행이 서는 자리(주인공, 볼프, 에다 순서). 문 근처 어디서 E를 눌러도 문지기가 일행 위에
 * 나타나지 않도록, 문지기 앞(카메라 쪽)에 화면 가로로 한 줄로 세운다. 화면에서 서로와 문지기에 겹치지 않는지는 검사가 본다.
 */
export const CORE_PARTY_SPOTS: readonly Vec2[] = [
  { x: 4.35, z: 2.65 },
  { x: 2.65, z: 0.95 },
  { x: 1.0, z: -0.7 },
];

/** 동력로 앞에서 핵심부로 들어가는 자리. 첫 승리 뒤에만 열리고, 다가가서 E를 누르면 들어간다. */
export const CORE_GATE: {
  readonly centre: Vec2;
  readonly radius: number;
  readonly prompt: string;
  readonly replayPrompt: string;
} = {
  centre: { x: 11.4, z: -3.0 },
  radius: 2.6,
  prompt: '동력로 핵심부로 들어가기',
  /** 보스를 쓰러뜨린 뒤 같은 자리에서 결말을 다시 볼 때의 안내. */
  replayPrompt: '결말 다시 보기',
};

/** 적 무리에 이만큼 다가가면 싸움이 붙는다. */
export const AMBUSH_RADIUS = 4.2;

/** 진행 단계마다 덧붙이는 길 안내. 마을 배치가 임시라서 대사에 나오는 방향과 다를 수 있어 따로 알려 준다. */
export const QUEST_HINTS: readonly string[] = [
  '오린은 광장 서쪽에 서 있습니다.',
  '동력로는 광장 동쪽 끝에 있습니다. 집 앞의 주민들도 그날 밤의 단서를 알고 있습니다.',
  '룬 대장간은 광장 북쪽, 모루 간판이 걸린 집입니다. 핵심부 입구는 동력로 바로 옆입니다. 물레방앗간 서쪽 빈터도 살펴보세요.',
  '동력로 옆 핵심부 입구에서 결말을 다시 볼 수 있습니다. J를 누르면 여행 수첩이 펴집니다.',
];
