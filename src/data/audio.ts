/**
 * 소리 파일. 모두 Higgsfield로 만들었다(배경 음악 ElevenLabs Music, 효과음 Mirelo).
 * 원본과 자르는 도구는 프로젝트 파일 nocturne-stage3/audio/에 있다(loopify.py: 음악 이음매, cut.py: 효과음 토막).
 */

/** 배경 음악. 모두 끝과 처음을 겹쳐 둔 반복곡이다. */
export const MUSIC = {
  title: '/assets/audio/music/title.mp3',
  town: '/assets/audio/music/town.mp3',
  battle: '/assets/audio/music/battle.mp3',
  boss: '/assets/audio/music/boss.mp3',
  ending: '/assets/audio/music/ending.mp3',
} as const;

export type MusicTrack = keyof typeof MUSIC;

interface CueSpec {
  readonly file: string;
  /** 이 소리만의 크기(0~1). 효과음 음량 설정이 그 위에 곱해진다. */
  readonly gain: number;
  /** 재생 빠르기. 1보다 크면 높고 짧게 들린다. */
  readonly rate?: number;
  /** 같은 소리가 되풀이될 때 단조롭지 않게 빠르기를 이만큼 흔든다(±). */
  readonly jitter?: number;
}

const sfx = (name: string) => `/assets/audio/sfx/${name}.mp3`;

/** 효과음. 같은 파일을 빠르기만 바꿔 다른 소리로 쓰기도 한다(보상 = 높은 맑은 소리). */
export const SOUND_CUES = {
  uiMove: { file: sfx('ui-move'), gain: 0.35, jitter: 0.05 },
  uiSelect: { file: sfx('ui-select'), gain: 0.45, rate: 1.2 },
  uiCancel: { file: sfx('ui-cancel'), gain: 0.5 },
  slash: { file: sfx('slash'), gain: 0.55, jitter: 0.08 },
  hitFlesh: { file: sfx('hit-flesh'), gain: 0.75, jitter: 0.08 },
  hitBarrier: { file: sfx('hit-barrier'), gain: 0.6, jitter: 0.06 },
  shatter: { file: sfx('shatter'), gain: 0.8 },
  guard: { file: sfx('guard'), gain: 0.55, jitter: 0.05 },
  runeCast: { file: sfx('rune-cast'), gain: 0.5, jitter: 0.05 },
  runeHit: { file: sfx('rune-hit'), gain: 0.65, jitter: 0.06 },
  bloodMoon: { file: sfx('blood-moon'), gain: 0.75 },
  drain: { file: sfx('drain'), gain: 0.55 },
  toll: { file: sfx('toll'), gain: 0.9 },
  heal: { file: sfx('heal'), gain: 0.55 },
  barrierUp: { file: sfx('barrier-up'), gain: 0.5 },
  battleStart: { file: sfx('battle-start'), gain: 0.65 },
  victory: { file: sfx('victory'), gain: 0.7 },
  defeat: { file: sfx('defeat'), gain: 0.7 },
  knockout: { file: sfx('knockout'), gain: 0.7 },
  tear: { file: sfx('tear'), gain: 0.6, jitter: 0.06 },
  forge: { file: sfx('forge'), gain: 0.6 },
  reward: { file: sfx('ui-select'), gain: 0.5, rate: 1.5 },
  whoosh: { file: sfx('slash'), gain: 0.3, rate: 0.6 },
} as const satisfies Record<string, CueSpec>;

export type SoundCue = keyof typeof SOUND_CUES;
export type { CueSpec };
