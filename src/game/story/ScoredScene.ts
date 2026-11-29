import type { Soundtrack } from '../../audio/Soundtrack';
import type { MusicTrack, SoundCue } from '../../data/audio';
import type { StoryScene } from './scene';

/**
 * 장면이 시작될 때 곡을 바꾸고 알림음을 한 번 낸다(장식자). 장면 자체는 소리를 모른다.
 * 전투가 시작되면 전투곡과 시작음이 나는 식으로 쓴다.
 */
export class ScoredScene implements StoryScene {
  constructor(
    private readonly inner: StoryScene,
    private readonly sound: Soundtrack,
    private readonly track: MusicTrack | null,
    private readonly sting: SoundCue | null = null,
  ) {}

  get finished(): boolean {
    return this.inner.finished;
  }

  begin(): void {
    this.sound.music(this.track);
    if (this.sting) this.sound.cue(this.sting);
    this.inner.begin();
  }

  update(dt: number): void {
    this.inner.update(dt);
  }

  next(): StoryScene | null {
    return this.inner.next();
  }
}
