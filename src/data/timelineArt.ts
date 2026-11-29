/**
 * 시간 막대 그림. 판, 말의 테두리, 시간 표시, "행동" 문은 Higgsfield로 그린 종이 오리기 그림이고,
 * 말 안의 얼굴은 게임 속 서 있는 그림에서 머리만 오려 낸 것이다(아군은 문이 있는 오른쪽, 적은 왼쪽을 본다).
 * 원본과 지시문은 프로젝트 파일 nocturne-stage3/motion/(timeline.json, raw/)에 있다.
 */
const ui = (name: string) => `/assets/ui/timeline/${name}.webp`;

/** 이름으로 말 안에 넣을 얼굴을 고른다. 이름이 같은 적(균열의 잔향 둘)은 같은 얼굴이다. */
const FACES: readonly (readonly [string, string])[] = [
  ['리시엔', ui('face-lucien')],
  ['볼프', ui('face-wolf')],
  ['에다', ui('face-eda')],
  ['폭주한 파수기', ui('face-sentinel')],
  ['균열의 잔향', ui('face-echo')],
  ['재의 종지기', ui('face-bellkeeper')],
  ['혈정석 파수기', ui('face-warden')],
];

/** 말 안에 넣을 얼굴 그림. 없으면 null이고, 말은 이름 첫 글자를 보여 준다. */
export function timelineFaceFor(name: string): string | null {
  return FACES.find(([who]) => name.startsWith(who))?.[1] ?? null;
}

/** 시간 막대의 나머지 그림. 자리와 크기는 style.css의 .timeline 부분이 정한다. */
export const TIMELINE_ART = {
  plaque: ui('plaque'),
  allyRing: ui('ring-ally'),
  foeRing: ui('ring-foe'),
  flowing: ui('hourglass-flow'),
  paused: ui('hourglass-stop'),
  acting: ui('acting'),
  gate: ui('gate'),
} as const;
