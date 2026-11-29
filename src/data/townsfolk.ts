import type { SuppliesState } from '../battle/Supplies';
import type { Pose } from '../game/states/characterStates';
import type { ActorSpec, FixtureSpec } from './chapter1Scene';
import type { Line } from './chapter1';
import { RIFT_ECHO } from './sprites';

/**
 * 회색종 마을의 주민과 곁가지 전투. 주민은 집 앞에 서서 진행 단계마다 다른 이야기를 하고,
 * 처음 만나면 작은 선물을 준다. 좌표는 data/town.ts의 집 자리 앞 빈 바닥이다.
 */

/** 진행 단계(0~3)마다 하는 말. */
export type StagedLines = Readonly<Record<0 | 1 | 2 | 3, readonly Line[]>>;

/** 주민이 한 번만 주는 것. */
export interface FolkGift {
  /** 이 표시가 있어야 준다(없으면 처음 말을 걸 때). */
  readonly needs?: string;
  readonly supplies: Partial<SuppliesState>;
  /** 받을 때 덧붙는 말. */
  readonly line: Line;
}

export interface FolkSpec extends FixtureSpec {
  /** 표시와 수첩에 쓰는 이름. */
  readonly id: string;
  readonly talkRadius: number;
  readonly prompt: string;
  readonly talk: StagedLines;
  readonly gift?: FolkGift;
  /** 만난 뒤 수첩 「세계와 인물」에 더해지는 소개. */
  readonly entry: { readonly title: string; readonly sub: string; readonly body: string };
}

/** 그 주민을 만났다는 표시. */
export const metMark = (id: string): string => `met:${id}`;
/** 그 주민의 선물을 받았다는 표시. */
export const giftMark = (id: string): string => `gift:${id}`;
/** 곁가지 전투를 이겼다는 표시. */
export const RIVERSIDE_MARK = 'won:riverside';

const site = (x: number, z: number) => ({
  x,
  z,
  block: { width: 0.8, depth: 0.45 },
  shadow: { width: 0.8, depth: 0.45, height: 1.4, round: true },
});

export const TOWNSFOLK: readonly FolkSpec[] = [
  {
    id: 'innkeeper',
    image: '/assets/props/folk/innkeeper.webp',
    height: 2.15,
    site: site(-13.4, -5.4),
    talkRadius: 2.2,
    prompt: '여관 주인 마르타와 이야기하기',
    entry: {
      title: '여관 주인 마르타',
      sub: '「잿빛 등불」 여관',
      body: '마을에서 가장 늦게 불을 끄는 사람. 종이 멎던 밤에도 손님들에게 수프를 퍼 주었다. 소문은 모두 그녀의 탁자를 거쳐 간다.',
    },
    gift: {
      supplies: { potions: 1 },
      line: {
        name: '여관 주인 마르타',
        text: '빈손으로 보낼 순 없지. 우리 집 약초주야. 상처에 바르든 마시든 맘대로 해. (회복약 +1)',
      },
    },
    talk: {
      0: [
        { name: '여관 주인 마르타', text: '어서 와요, 나그네님. 종이 멎은 뒤로 손님이 뚝 끊겼지 뭐예요.' },
        {
          name: '여관 주인 마르타',
          text: '무슨 일인지 알고 싶으면 광장의 오린 할아버지부터 찾아가 봐요. 그 양반은 마을 일을 다 적어 두거든.',
        },
      ],
      1: [
        {
          name: '여관 주인 마르타',
          text: '그 밤에 이상한 손님이 있었어요. 두건을 깊게 쓰고, 혈정석 냄새를 풍기면서 동력로 쪽만 물어보더라고.',
        },
        { name: '리시엔', text: '궁정 사람이었습니까?' },
        {
          name: '여관 주인 마르타',
          text: '글쎄, 말투는 귀족 같았는데 손은 기공사처럼 기름투성이였어요. 숙박부에는 이름 대신 종 그림만 그려 놨고요.',
        },
      ],
      2: [
        {
          name: '여관 주인 마르타',
          text: '동력로 앞이 조용해졌다는 소식이 벌써 돌았어요. 오늘 밤은 사람들이 조금은 잠들 수 있겠네.',
        },
        { name: '볼프', text: '아직 끝난 게 아니다. 핵심부의 종이 남았다.' },
      ],
      3: [
        { name: '여관 주인 마르타', text: '종소리가 다시 들려요. 이렇게 반가운 소리였는지 몰랐네.' },
        { name: '여관 주인 마르타', text: '언제든 들러요. 세 분 자리는 비워 둘 테니까.' },
      ],
    },
  },
  {
    id: 'bellkeep',
    image: '/assets/props/folk/bellkeep.webp',
    height: 2.3,
    // 종탑 앞 골목은 통나무 울타리와 통에 막혀 있어, 광장 서쪽 여관과 기록관 사이로 내려와 서 있다.
    site: site(-6.8, -5.8),
    talkRadius: 2.0,
    prompt: '종탑지기 토비아스와 이야기하기',
    entry: {
      title: '종탑지기 토비아스',
      sub: '회색종 마을의 종탑지기',
      body: '마흔 해 동안 하루 세 번 종을 친 노인. 동력로의 큰 종과 종탑의 종이 같은 장인의 손에서 나왔다고 믿는다.',
    },
    gift: {
      supplies: { shards: 2 },
      line: {
        name: '종탑지기 토비아스',
        text: '종 받침에 박혀 있던 혈정석 조각이야. 내게는 쓸모가 없으니 대장간에 가져가게. (혈정석 +2)',
      },
    },
    talk: {
      0: [
        {
          name: '종탑지기 토비아스',
          text: '내 종이 멎은 게 아닐세. 동력로의 큰 종이 멎으니, 이 종도 따라 숨을 죽인 게야.',
        },
      ],
      1: [
        {
          name: '종탑지기 토비아스',
          text: '동력로의 큰 종은 사람이 아니라 혈정석의 힘으로 울리지. 누가 그 힘을 거꾸로 돌렸다면, 종은 분노해서 스스로 움직일 걸세.',
        },
        { name: '에다', text: '종이… 스스로요?' },
        {
          name: '종탑지기 토비아스',
          text: '옛사람들은 그걸 「재의 종지기」라고 불렀지. 조심하게, 그건 내려칠 때 땅부터 울린다네.',
        },
      ],
      2: [
        {
          name: '종탑지기 토비아스',
          text: '핵심부로 간다고? 종지기가 철퇴를 높이 들면 물러서게. 내려친 다음 숨을 고를 때가 기회야.',
        },
        { name: '리시엔', text: '조언 감사합니다. 박자를 세어 두죠.' },
      ],
      3: [
        { name: '종탑지기 토비아스', text: '들리나? 두 종이 다시 같은 박자로 울리고 있어.' },
        {
          name: '종탑지기 토비아스',
          text: '그런데 이상하지. 큰 종 안쪽에 새겨진 이름 하나가 긁혀 지워져 있더군.',
        },
      ],
    },
  },
  {
    id: 'millgirl',
    image: '/assets/props/folk/millgirl.webp',
    height: 1.7,
    site: site(-5.0, 5.6),
    talkRadius: 2.2,
    prompt: '방앗간 아이 니나와 이야기하기',
    entry: {
      title: '방앗간 아이 니나',
      sub: '물레방앗간의 막내',
      body: '수차가 멈춘 뒤에도 밀가루 자루를 나르는 씩씩한 아이. 방앗간 서쪽 빈터에서 일렁이는 그림자를 처음 본 사람이다.',
    },
    gift: {
      needs: RIVERSIDE_MARK,
      supplies: { potions: 1 },
      line: {
        name: '방앗간 아이 니나',
        text: '이거 엄마가 구운 꿀빵이에요! 먹으면 힘이 날 거예요. (회복약 +1)',
      },
    },
    talk: {
      0: [
        { name: '방앗간 아이 니나', text: '수차가 안 돌아요. 종이 멎던 날부터요. 아빠는 동력로 탓이래요.' },
      ],
      1: [
        {
          name: '방앗간 아이 니나',
          text: '저기요, 방앗간 서쪽 빈터에 밤마다 일렁이는 그림자가 있어요. 사람 모양인데 발이 없어요!',
        },
        {
          name: '에다',
          text: '균열의 잔향이에요. 동력로에서 새어 나온 힘이 뭉친 거죠. 그냥 두면 사람을 다치게 할 거예요.',
        },
        { name: '볼프', text: '가는 길에 들르자. 아이들이 지나다니는 곳이다.' },
      ],
      2: [
        {
          name: '방앗간 아이 니나',
          text: '동력로 앞 괴물을 무찔렀다면서요? 빈터의 그림자도 좀 봐 주세요. 무서워서 밀가루를 못 나르겠어요.',
        },
      ],
      3: [{ name: '방앗간 아이 니나', text: '수차가 다시 돌아요! 끼익 끼익, 이 소리 정말 좋아요.' }],
    },
  },
  {
    id: 'merchant',
    image: '/assets/props/folk/merchant.webp',
    height: 2.2,
    site: site(-10.8, 0.2),
    talkRadius: 2.2,
    prompt: '잡화상 헨릭과 이야기하기',
    entry: {
      title: '잡화상 헨릭',
      sub: '떠돌이 잡화상',
      body: '세 나라를 오가며 장사하는 상인. 장부에 적힌 숫자는 거짓말을 하지 않는다고 믿는다. 혈정석 시세의 변화를 누구보다 먼저 알아챈다.',
    },
    gift: {
      supplies: { gold: 40 },
      line: {
        name: '잡화상 헨릭',
        text: '선금이라 생각하시죠. 이 마을이 다시 돌아가야 저도 장사를 하니까요. (은화 +40)',
      },
    },
    talk: {
      0: [
        {
          name: '잡화상 헨릭',
          text: '혈정석 값이 하룻밤 새 세 배가 됐습니다. 동력로가 멈춘 걸 누군가는 미리 알았다는 뜻이죠.',
        },
      ],
      1: [
        {
          name: '잡화상 헨릭',
          text: '종이 멎기 사흘 전, 누가 이 근방 혈정석을 몽땅 사들였습니다. 대금은 궁정 은화였고요.',
        },
        { name: '리시엔', text: '…베르몽의 은화를 쓰는 건 궁정만이 아닙니다. 장부를 보여 주시겠습니까?' },
        {
          name: '잡화상 헨릭',
          text: '구매자 칸은 비어 있습니다. 대신 날인 자리에 종 모양 도장이 찍혀 있더군요.',
        },
      ],
      2: [
        {
          name: '잡화상 헨릭',
          text: '대장간에 들르셨습니까? 그레타의 망치는 값을 하죠. 은화가 모자라면 마을 사람들 부탁부터 들어 보세요.',
        },
      ],
      3: [
        {
          name: '잡화상 헨릭',
          text: '시세가 제자리로 돌아오고 있습니다. 그런데 사들인 혈정석은 아직 어디에도 풀리지 않았어요. 어디로 갔을까요.',
        },
      ],
    },
  },
];

/** 물레방앗간 서쪽 빈터의 곁가지 전투. 첫 선택 뒤부터 보스를 쓰러뜨리기 전까지 열려 있다. */
export const RIVERSIDE: {
  readonly foes: readonly ActorSpec<Pose>[];
  readonly radius: number;
  readonly opening: string;
  readonly lines: readonly Line[];
  readonly result: {
    readonly title: string;
    readonly heading: string;
    readonly body: string;
    readonly note: string;
  };
  readonly chronicle: string;
} = {
  foes: [
    {
      id: 'e0',
      sheet: RIFT_ECHO,
      body: { speed: 4.8, radius: 0.45, height: RIFT_ECHO.height },
      start: { x: -11.2, z: 7.2 },
      reach: 'close',
    },
    {
      id: 'e1',
      sheet: RIFT_ECHO,
      body: { speed: 4.8, radius: 0.45, height: RIFT_ECHO.height },
      start: { x: -12.6, z: 8.8 },
      reach: 'close',
    },
  ],
  radius: 3.4,
  opening: '빈터의 그림자가 일어선다',
  lines: [
    { name: '에다', text: '니나가 말한 그림자예요. 동력로에서 흘러나온 힘이 여기까지 왔네요.' },
    { name: '볼프', text: '둘이다. 아이들이 오기 전에 정리한다.' },
  ],
  result: {
    title: '곁가지 승리',
    heading: '빈터의 그림자가 흩어졌다',
    body: '균열의 잔향 둘이 종이 조각처럼 흩어졌다. 이제 방앗간 아이들이 마음 놓고 빈터를 지나다닐 수 있다.',
    note: '은화 +60 · 혈정석 +2 · 회복약 +1 · 경험치 +40',
  },
  chronicle: '물레방앗간 서쪽 빈터에서 균열의 잔향 둘을 흩어 놓았다. 니나가 꿀빵을 구워 주겠다고 했다.',
};
