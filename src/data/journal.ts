// 여행 수첩과 결말 화면에 쓰는 문구와 그림.
import type { ChronicleText } from '../story/Chronicle';
import type { Faction } from './chapter1';
import { RIVERSIDE, RIVERSIDE_MARK } from './townsfolk';

export const CHRONICLE: ChronicleText = {
  met: '광장에서 기록관 오린에게 종이 멎은 날의 이야기를 들었다.',
  choice: {
    human: '주민을 먼저 대피시키기로 했다. 마을 사람들이 길을 열어 주었다.',
    wolf: '군단과 함께 방호선을 세우기로 했다. 볼프의 부하들이 성문을 지킨다.',
    vampire: '귀족의 계약부터 조사하기로 했다. 궁정의 장부가 우리 손에 들어왔다.',
  },
  firstVictory: '동력로 앞에서 폭주한 파수기와 균열의 잔향을 멈췄다. 핵심부로 가는 길이 드러났다.',
  boss: '핵심부에서 재의 종지기를 쓰러뜨리고 종을 멈췄다. 원본 기록의 마지막 장은 지워져 있었다.',
  marks: { [RIVERSIDE_MARK]: RIVERSIDE.chronicle },
  empty: '아직 기록된 사건이 없다. 광장의 기록관과 이야기해 보자.',
};

/** 수첩 「세계와 인물」 쪽의 인물 소개. */
export const PEOPLE = [
  {
    title: '리시엔',
    sub: '혈월의 귀족 · 뱀파이어',
    body: '베르몽 궁정 가문의 후계자. 장부와 계약으로 말하지만, 실종된 광부의 이름을 먼저 묻는다. 혈월 찌르기로 배리어를 꿰뚫고 생명력을 빨아들인다.',
  },
  {
    title: '볼프',
    sub: '철랑의 장교 · 늑대인간',
    body: '아이젠볼프 군단의 장교. 명령을 따르지만, 안에 사람이 남아 있다면 구조가 먼저라고 말한다. 강철 파쇄로 적의 배리어를 부순다.',
  },
  {
    title: '에다',
    sub: '룬 기공사 · 인간',
    body: '루멘 자유도시의 기공사. 동력로의 안전장치가 거꾸로 돌려진 것을 처음 알아챘다. 룬 탄으로 적 모두를 치고, 위급한 동료를 수복한다.',
  },
  {
    title: '기록관 오린',
    sub: '회색종 마을의 기록관',
    body: '세 종족 누구의 편도 들지 않고 마을의 일을 적어 온 노인. 종이 멎은 날의 이야기를 처음 들려준다.',
  },
  {
    title: '대장장이 그레타',
    sub: '룬 대장간의 주인',
    body: '종이 멎은 뒤에도 화로 불을 지킨 대장장이. 은화와 혈정석만 있으면 무기와 방어구를 +3까지 실패 없이 벼려 준다.',
  },
] as const;

/** 수첩 「안내」 쪽. */
export const GUIDE = [
  {
    title: '이동과 조사',
    body: 'WASD나 방향키로 걷고, 바닥을 누르면 그곳까지 걸어갑니다.\n사람이나 문 가까이에서 E를 누르면 말을 걸거나 들어갑니다. J는 이 수첩을 폅니다.',
  },
  {
    title: '시간이 멈추는 전투',
    body: '적을 만나면 걷던 자리에서 대형을 갖춥니다. 민첩이 높을수록 차례가 빨리 오고, 동료의 차례에는 시간이 멈춥니다.\n1~5로 명령을 고르고, 적이 여럿이면 대상을 고릅니다. Shift를 누르고 있으면 모두의 수치가 보입니다.',
  },
  {
    title: '동료의 조합',
    body: '리시엔의 혈월 찌르기는 배리어를 무시하고 흡혈합니다. 볼프의 강철 파쇄는 배리어를 크게 깎고, 깨지면 적의 행동이 늦어집니다. 에다는 모두를 치는 룬 과부하와 수복 술식을 씁니다. 기본 공격은 마력을 3 되돌려 줍니다.',
  },
  {
    title: '성장과 저장',
    body: '이기면 경험치와 강화 재료를 얻습니다. 대장간의 그레타에게 무기와 방어구를 +3까지 강화하고, 화로 곁에서 쉬면 모두 회복합니다.\n여정은 선택, 승리, 강화 뒤에 이 브라우저에 저절로 저장됩니다.',
  },
] as const;

/** 고른 길마다 다른 결말 그림. */
export const ENDING_ART: Readonly<Record<Faction, { readonly image: string; readonly caption: string }>> = {
  human: {
    image: '/assets/endings/human.webp',
    caption: '새벽의 광장에서 등불을 든 마을 사람들이 세 사람을 둘러싸고 있다.',
  },
  wolf: {
    image: '/assets/endings/wolf.webp',
    caption:
      '해 질 녘 성문 앞, 방패를 든 군단이 마을 사람들을 등 뒤에 두고 서 있고 볼프가 명령서에 이름을 쓴다.',
  },
  vampire: {
    image: '/assets/endings/vampire.webp',
    caption: '촛불이 켜진 기록 보관소에서 리시엔이 세 나라의 계약서 위로 가문의 인장을 꺾는다.',
  },
};
