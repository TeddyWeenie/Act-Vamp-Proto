/**
 * 전투 효과 그림. Higgsfield(gpt_image_2_6)로 종이 오리기 화풍에 맞춰 그린 6칸 애니메이션이다.
 * 한 장에 3열×2행으로 칸이 나뉘고, 칸 순서(왼쪽 위부터)가 재생 순서다.
 * 원본과 지시문, 자르는 도구는 프로젝트 파일 nocturne-stage3/fx/에 있다(fx.py, fx2.py, pack.py).
 */
export const FX_SHEET_LAYOUT = { columns: 3, rows: 2, frames: 6 } as const;

export const FX_SHEETS = {
  /** 몸에 들어간 타격: 크림색·붉은 종이 별이 터진다. */
  hitFlesh: '/assets/fx/hit-flesh.webp',
  /** 배리어에만 맞은 타격: 푸른 육각 방패에 물결. */
  hitBarrier: '/assets/fx/hit-barrier.webp',
  /** 배리어가 깨짐: 푸른 종이 유리가 흩어진다. */
  shatter: '/assets/fx/shatter.webp',
  /** 방어 자세로 막음: 회색·크림 방패 문장. */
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
  /** 쓰러진 적이 찢어져 종이 구름으로 흩어짐. */
  vanish: '/assets/fx/vanish.webp',
  /**
   * 대쉬로 박차고 날아드는 순간의 바람: 발밑 흙먼지와 앞으로 휘감기는 바람 띠(오른쪽으로 분다).
   * 이것만 새 캐릭터 화풍(애니 셀)으로 그렸다. 원본과 지시문은 프로젝트 파일 nocturne-dash/에 있다.
   */
  dashWind: '/assets/fx/dash-wind.webp',
  /** 흩날리는 종이 조각 여섯 가지(칸마다 다른 모양, 흰 종이라 색을 입혀 쓴다). */
  scraps: '/assets/fx/scraps.webp',
} as const;

export type FxSheetName = keyof typeof FX_SHEETS;
