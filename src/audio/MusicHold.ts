import type { MusicTrack, SoundCue } from '../data/audio';
import type { Soundtrack } from './Soundtrack';

/**
 * 첫 화면이 떠 있는 동안에는 첫 화면의 곡을 틀고, 이야기가 바란 곡은 기억만 해 둔다(장식자).
 * 첫 화면을 닫으면(release) 이야기가 마지막으로 바란 곡으로 넘어간다.
 */
export class MusicHold implements Soundtrack {
  private holding: MusicTrack | null = null;
  private wanted: MusicTrack | null = null;

  constructor(private readonly inner: Soundtrack) {}

  hold(track: MusicTrack): void {
    this.holding = track;
    this.inner.music(track);
  }

  release(): void {
    this.holding = null;
    this.inner.music(this.wanted);
  }

  cue(cue: SoundCue): void {
    this.inner.cue(cue);
  }

  music(track: MusicTrack | null): void {
    this.wanted = track;
    if (this.holding === null) this.inner.music(track);
  }
}
