import { describe, expect, it } from 'vitest';
import { MusicHold } from '../src/audio/MusicHold';
import { SoundingEffects } from '../src/audio/SoundingEffects';
import type { Soundtrack } from '../src/audio/Soundtrack';
import type { MusicTrack, SoundCue } from '../src/data/audio';
import type { BattleEffects, Flight } from '../src/game/capabilities';
import { ScoredScene } from '../src/game/story/ScoredScene';
import type { StoryScene } from '../src/game/story/scene';
import { DEFAULT_SETTINGS, GameSettings } from '../src/settings/GameSettings';
import { ShakeGate } from '../src/settings/ShakeGate';

class Recorder implements Soundtrack {
  readonly cues: SoundCue[] = [];
  readonly tracks: (MusicTrack | null)[] = [];
  cue(cue: SoundCue): void {
    this.cues.push(cue);
  }
  music(track: MusicTrack | null): void {
    this.tracks.push(track);
  }
}

class ManualFlight implements Flight {
  landed = false;
}

class FakeEffects implements BattleEffects {
  readonly calls: string[] = [];
  readonly flight = new ManualFlight();
  burst(_at: unknown, kind: string): void {
    this.calls.push(`burst:${kind}`);
  }
  launch(): Flight {
    this.calls.push('launch');
    return this.flight;
  }
  bloodMoon(): void {
    this.calls.push('bloodMoon');
  }
  drain(): Flight {
    this.calls.push('drain');
    return this.flight;
  }
  toll(): void {
    this.calls.push('toll');
  }
  slash(): void {
    this.calls.push('slash');
  }
  dash(): void {
    this.calls.push('dash');
  }
  mend(_at: unknown, kind: string): void {
    this.calls.push(`mend:${kind}`);
  }
  vanish(): void {
    this.calls.push('vanish');
  }
}

const at = { x: 0, y: 1, z: 0 };
const away = { x: 1, z: 0 };

describe('SoundingEffects', () => {
  it('그림은 안쪽 이펙트가 그리고, 같은 순간에 맞는 소리를 낸다', () => {
    const inner = new FakeEffects();
    const sound = new Recorder();
    const effects = new SoundingEffects(inner, sound);
    effects.burst(at, 'shatter', away);
    effects.slash(at, away);
    effects.mend(at, 'barrier');
    effects.toll(at);
    expect(inner.calls).toEqual(['burst:shatter', 'slash', 'mend:barrier', 'toll']);
    expect(sound.cues).toEqual(['shatter', 'slash', 'barrierUp', 'toll']);
  });

  it('룬 탄은 쏠 때 시전음, 처음 닿았다고 읽힐 때 한 번만 터지는 소리', () => {
    const inner = new FakeEffects();
    const sound = new Recorder();
    const flight = new SoundingEffects(inner, sound).launch(at, at);
    expect(flight.landed).toBe(false);
    expect(sound.cues).toEqual(['runeCast']);
    inner.flight.landed = true;
    expect(flight.landed).toBe(true);
    expect(flight.landed).toBe(true);
    expect(sound.cues).toEqual(['runeCast', 'runeHit']);
  });
});

describe('MusicHold', () => {
  it('붙잡은 동안에는 이야기가 바란 곡을 기억만 하고, 놓으면 그 곡으로 넘어간다', () => {
    const inner = new Recorder();
    const hold = new MusicHold(inner);
    hold.hold('title');
    hold.music('town');
    hold.cue('uiSelect');
    expect(inner.tracks).toEqual(['title']);
    expect(inner.cues).toEqual(['uiSelect']);
    hold.release();
    expect(inner.tracks).toEqual(['title', 'town']);
    hold.music('battle');
    expect(inner.tracks).toEqual(['title', 'town', 'battle']);
  });
});

describe('ScoredScene', () => {
  it('장면이 시작될 때 곡을 바꾸고 알림음을 낸 뒤 안쪽 장면을 시작한다', () => {
    const order: string[] = [];
    const sound: Soundtrack = {
      cue: (cue) => order.push(`cue:${cue}`),
      music: (track) => order.push(`music:${track}`),
    };
    const inner: StoryScene = {
      finished: true,
      begin: () => order.push('begin'),
      update: () => undefined,
      next: () => null,
    };
    const scene = new ScoredScene(inner, sound, 'boss', 'battleStart');
    scene.begin();
    expect(order).toEqual(['music:boss', 'cue:battleStart', 'begin']);
    expect(scene.finished).toBe(true);
  });
});

describe('GameSettings', () => {
  const memory = () => {
    const data = new Map<string, string>();
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    };
  };

  it('바꾼 값을 0~1로 자르고 저장해 두었다가 다음에 그대로 읽는다', () => {
    const storage = memory();
    const settings = new GameSettings(storage);
    const seen: number[] = [];
    settings.watch((state) => seen.push(state.music));
    settings.update({ music: 1.7, shake: false });
    expect(settings.current).toEqual({ ...DEFAULT_SETTINGS, music: 1, shake: false });
    expect(seen).toEqual([DEFAULT_SETTINGS.music, 1]);
    expect(new GameSettings(storage).current).toEqual(settings.current);
  });

  it('저장한 값이 망가졌거나 저장 공간이 없으면 기본값을 쓴다', () => {
    const storage = memory();
    storage.setItem('nocturne.settings.v1', '{"master":"loud","shake":3}');
    expect(new GameSettings(storage).current).toEqual(DEFAULT_SETTINGS);
    expect(new GameSettings(null).current).toEqual(DEFAULT_SETTINGS);
  });
});

describe('ShakeGate', () => {
  it('설정에서 끄면 흔들지 않는다', () => {
    const shakes: number[] = [];
    let allowed = true;
    const gate = new ShakeGate({ shake: (strength) => shakes.push(strength) }, () => allowed);
    gate.shake(0.5);
    allowed = false;
    gate.shake(0.9);
    expect(shakes).toEqual([0.5]);
  });
});
