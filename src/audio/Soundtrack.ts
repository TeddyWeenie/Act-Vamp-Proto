import type { MusicTrack, SoundCue } from '../data/audio';

/**
 * 소리를 내는 것. 이야기와 전투는 소리가 어떻게 나는지(WebAudio인지, 아예 안 나는지) 모르고 이것에만 기댄다.
 */
export interface Soundtrack {
  /** 효과음 한 번. */
  cue(cue: SoundCue): void;
  /** 배경 음악을 바꾼다. 같은 곡이면 그대로 두고, null이면 잦아들며 멈춘다. */
  music(track: MusicTrack | null): void;
}

/** 아무 소리도 내지 않는 소리(시험, 소리를 쓸 수 없는 브라우저). */
export class SilentSoundtrack implements Soundtrack {
  cue(): void {}
  music(): void {}
}
