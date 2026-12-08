/**
 * 전투 효과 그림. Higgsfield(gpt_image_2_6)로 캐릭터와 같은 애니 셀 화풍(또렷한 2~3단 명암, 짙은 갈색 선)에 맞춰
 * 그린 6칸 애니메이션이다(2026-12-08, 예전 종이 오리기 그림을 대체).
 * 한 장에 3열×2행으로 칸이 나뉘고, 칸 순서(왼쪽 위부터)가 재생 순서다.
 * 원본과 지시문, 자르는 도구는 프로젝트 파일 nocturne-style-unify/fx/에 있다(prompts.py, jobs.json, tools/pack2.py).
 */
export const FX_SHEET_LAYOUT = { columns: 3, rows: 2, frames: 6 } as const;

export const FX_SHEETS = {
  /** 몸에 들어간 타격: 하얀 심지에 노랑·빨강 테의 충격 별이 터진다. */
  hitFlesh: '/assets/fx/hit-flesh.webp',
  /** 배리어에만 맞은 타격: 푸른 육각 방패에 물결. */
  hitBarrier: '/assets/fx/hit-barrier.webp',
  /** 배리어가 깨짐: 푸른 결정 조각이 흩어진다. */
  shatter: '/assets/fx/shatter.webp',
  /** 방어 자세로 막음: 금테 두른 방패 문장. */
  guard: '/assets/fx/guard.webp',
  /** 근접 공격의 베기 자국. */
  slash: '/assets/fx/slash.webp',
  /** 에다의 룬 탄(돌며 나는 원반). 여섯 칸을 되풀이한다. */
  runeBolt: '/assets/fx/rune-bolt.webp',
  /** 지팡이 끝에서 열리는 술식 고리. */
  runeCast: '/assets/fx/rune-cast.webp',
  /** 룬 탄이 닿아 터짐. */
  runeHit: '/assets/fx/rune-hit.webp',
  /** 리시엔의 혈월 찌르기. */
  bloodMoon: '/assets/fx/blood-moon.webp',
  /** 흡혈한 기운이 리시엔에게 모여듦. */
  drain: '/assets/fx/drain.webp',
  /** 재의 종지기가 철퇴로 땅을 내리친 충격파. */
  toll: '/assets/fx/toll.webp',
  /** 생명력 회복. */
  heal: '/assets/fx/heal.webp',
  /** 배리어 회복. */
  barrierUp: '/assets/fx/barrier-up.webp',
  /** 쓰러진 적이 보랏빛 연기 뭉치로 피어올라 사라짐. */
  vanish: '/assets/fx/vanish.webp',
  /** 흩날리는 작은 조각 여섯 가지(칸마다 다른 모양, 흰색이라 색을 입혀 쓴다). */
  scraps: '/assets/fx/scraps.webp',
  /** 근접형이 달려들 때 발밑에서 튀는 흙먼지 고리(오른쪽으로 달려 나가는 모양). */
  dashBurst: '/assets/fx/dash-burst.webp',
  /** 달려드는 몸 뒤에 남는 속도선(오른쪽을 가리킴). */
  dashStreak: '/assets/fx/dash-streak.webp',
} as const;

export type FxSheetName = keyof typeof FX_SHEETS;
