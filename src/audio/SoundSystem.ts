import { MUSIC, SOUND_CUES, type CueSpec, type MusicTrack, type SoundCue } from '../data/audio';
import type { SettingsState } from '../settings/GameSettings';
import type { Soundtrack } from './Soundtrack';

/** 곡이 바뀔 때 앞 곡이 잦아들고 새 곡이 올라오는 시간(초). */
const CROSSFADE_SECONDS = 1.2;
/** 일시 정지 중 음악 크기(평소의 비율). */
const DUCKED = 0.35;
/** 같은 효과음이 이보다 촘촘하면 하나로 친다(연타 때 소리가 뭉개지지 않게). */
const MIN_REPEAT_SECONDS = 0.04;

/** 음악 한 곡: 그 곡을 재생하는 audio 요소와 그 곡만의 크기 조절. */
interface Deck {
  readonly track: MusicTrack;
  readonly element: HTMLAudioElement;
  readonly gain: GainNode;
}

/**
 * 브라우저에서 소리를 낸다. 효과음은 미리 풀어 둔 소리 조각(AudioBuffer)으로, 음악은 audio 요소로 흘려 보낸다.
 * 모두 전체 → 음악/효과음 크기를 거쳐 나가므로 설정을 바꾸면 바로 들린다.
 * 브라우저는 사용자가 한 번 누르기 전에는 소리를 막으므로, 그 전에 요청한 음악은 기억해 뒀다가 첫 입력 때 튼다.
 */
export class SoundSystem implements Soundtrack {
  private readonly context: AudioContext;
  private readonly master: GainNode;
  private readonly musicBus: GainNode;
  private readonly duck: GainNode;
  private readonly sfxBus: GainNode;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly lastPlayed = new Map<SoundCue, number>();
  private deck: Deck | null = null;
  private wanted: MusicTrack | null = null;
  private unlocked = false;

  constructor() {
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.musicBus = this.context.createGain();
    this.duck = this.context.createGain();
    this.sfxBus = this.context.createGain();
    this.musicBus.connect(this.duck).connect(this.master);
    this.sfxBus.connect(this.master);
    this.master.connect(this.context.destination);

    for (const type of ['pointerdown', 'keydown', 'touchend'] as const) {
      window.addEventListener(type, this.unlock, { capture: true });
    }
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  /** 효과음 파일을 모두 미리 받아 풀어 둔다. 하나가 실패해도 나머지는 쓴다. */
  async preload(): Promise<void> {
    const files = [...new Set(Object.values(SOUND_CUES).map((spec: CueSpec) => spec.file))];
    await Promise.all(
      files.map(async (file) => {
        try {
          const response = await fetch(file);
          const data = await response.arrayBuffer();
          this.buffers.set(file, await this.context.decodeAudioData(data));
        } catch (error) {
          console.warn('효과음을 불러오지 못함', file, error);
        }
      }),
    );
  }

  /** 설정의 음량을 그대로 따른다. */
  apply(settings: SettingsState): void {
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(settings.master, now, 0.03);
    this.musicBus.gain.setTargetAtTime(settings.music, now, 0.03);
    this.sfxBus.gain.setTargetAtTime(settings.sfx, now, 0.03);
  }

  /** 일시 정지 중에는 음악을 낮춘다. */
  setDucked(ducked: boolean): void {
    this.duck.gain.setTargetAtTime(ducked ? DUCKED : 1, this.context.currentTime, 0.15);
  }

  cue(cue: SoundCue): void {
    const spec: CueSpec = SOUND_CUES[cue];
    const buffer = this.buffers.get(spec.file);
    if (!buffer || !this.unlocked) return;
    const now = this.context.currentTime;
    if (now - (this.lastPlayed.get(cue) ?? -1) < MIN_REPEAT_SECONDS) return;
    this.lastPlayed.set(cue, now);

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const jitter = spec.jitter ?? 0;
    source.playbackRate.value = (spec.rate ?? 1) * (1 + (Math.random() * 2 - 1) * jitter);
    const gain = this.context.createGain();
    gain.gain.value = spec.gain;
    source.connect(gain).connect(this.sfxBus);
    source.start();
  }

  music(track: MusicTrack | null): void {
    this.wanted = track;
    if (this.unlocked) this.switchTo(track);
  }

  private switchTo(track: MusicTrack | null): void {
    if (this.deck?.track === track) return;
    const now = this.context.currentTime;
    const old = this.deck;
    if (old) {
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(old.gain.gain.value, now);
      old.gain.gain.linearRampToValueAtTime(0, now + CROSSFADE_SECONDS);
      window.setTimeout(
        () => {
          old.element.pause();
          old.gain.disconnect();
        },
        CROSSFADE_SECONDS * 1000 + 50,
      );
    }
    this.deck = track ? this.open(track, now) : null;
  }

  private open(track: MusicTrack, now: number): Deck {
    const element = new Audio(MUSIC[track]);
    element.loop = true;
    element.preload = 'auto';
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + CROSSFADE_SECONDS);
    this.context.createMediaElementSource(element).connect(gain).connect(this.musicBus);
    void element.play().catch(() => {
      // 아직 소리가 막혀 있으면 다음 입력 때 다시 튼다.
      this.unlocked = false;
      if (this.deck?.element === element) this.deck = null;
    });
    return { track, element, gain };
  }

  private readonly unlock = (): void => {
    if (this.unlocked) return;
    this.unlocked = true;
    void this.context.resume();
    this.switchTo(this.wanted);
  };

  /** 탭이 가려지면 소리를 멈추고, 돌아오면 다시 낸다. */
  private readonly onVisibility = (): void => {
    if (document.hidden) {
      void this.context.suspend();
      this.deck?.element.pause();
    } else if (this.unlocked) {
      void this.context.resume();
      void this.deck?.element.play().catch(() => undefined);
    }
  };
}
