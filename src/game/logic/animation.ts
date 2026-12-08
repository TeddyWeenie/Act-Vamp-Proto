export interface Clip {
  frames: number;
  fps: number;
  loop: boolean;
  /**
   * 칸마다 머무는 시간(초). 적으면 fps를 무시하고 이 값을 쓴다.
   * 공격처럼 강한 자세에서 멈췄다가 다음 자세로 끊어 넘어가는 동작(키 포즈 + 홀드)에 쓴다.
   */
  holds?: readonly number[];
  /** 맞는 순간이 시작되는 칸(0부터). 이 칸이 뜨는 때에 맞춰 타격, 히트 스톱, 숫자가 나온다. */
  impact?: number;
  /**
   * 대쉬처럼 제자리에서 힘을 모았다가 튀어 나가는 동작의, 몸이 땅을 떠나 나는 칸(0부터).
   * 이 칸이 뜰 때까지는 제자리에 있고, 이 칸부터 움직인다. 마지막 칸이면 닿을 때까지 그 자세로 머문다.
   */
  launch?: number;
}

/** 한 번 재생하는 데 걸리는 시간(초). */
export function clipLength(clip: Clip): number {
  return clip.holds ? clip.holds.reduce((sum, hold) => sum + hold, 0) : clip.frames / clip.fps;
}

/** 그 칸이 처음 뜨는 때(초). */
export function frameStart(clip: Clip, frame: number): number {
  if (!clip.holds) return frame / clip.fps;
  let time = 0;
  for (let i = 0; i < frame; i++) time += clip.holds[i] ?? 0;
  return time;
}

/** 휘두르기 시작해서 맞는 순간까지의 시간(초). 맞는 칸을 적지 않은 동작은 null. */
export function impactTime(clip: Clip): number | null {
  return clip.impact === undefined ? null : frameStart(clip, clip.impact);
}

/** 제자리에서 힘을 모으는 시간(초). 튀어 나가는 칸을 적지 않은 동작은 0(바로 움직임). */
export function launchTime(clip: Clip): number {
  return clip.launch === undefined ? 0 : frameStart(clip, clip.launch);
}

/** 경과 시간에서 현재 프레임 번호를 구한다. 반복하지 않는 동작은 마지막 프레임에서 멈춘다. */
export function frameAt(clip: Clip, time: number): number {
  const t = Math.max(0, time);
  if (clip.holds) {
    const length = clipLength(clip);
    let local = clip.loop && length > 0 ? t % length : t;
    for (let i = 0; i < clip.frames; i++) {
      local -= clip.holds[i] ?? 0;
      if (local < 0) return i;
    }
    return clip.frames - 1;
  }
  const index = Math.floor(t * clip.fps);
  return clip.loop ? index % clip.frames : Math.min(index, clip.frames - 1);
}

export function isFinished(clip: Clip, time: number): boolean {
  return !clip.loop && time >= clipLength(clip) - 1e-9;
}
