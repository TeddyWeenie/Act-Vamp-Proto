import type { Occluder, OcclusionTarget, SightMap, Updatable } from '../capabilities';
import type { Vec2, Vec3 } from '../logic/view';

/** 자리를 미리 살펴볼 때 세워 보는 몸의 절반 폭. */
const PROBE_HALF_WIDTH = 0.4;
/** 자리를 미리 살펴볼 때 몸을 몇 높이로 나눠 살피는지. 키가 다른 누가 서도 가리는지 알 수 있게 촘촘히 본다. */
const PROBE_STEP = 0.35;

/** 발목(첫 값)과, 허리 아래부터 키까지 촘촘한 높이들. 첫 값은 발목이라 소품은 보지 않는다. */
function probeHeights(height: number): number[] {
  const heights = [0.25];
  for (let y = 0.6; y < height; y += PROBE_STEP) heights.push(y);
  heights.push(height * 0.95);
  return heights;
}

/**
 * 지켜보는 대상들이 어떤 것에 가려졌는지 살펴서, 가린 것에게 알려 준다.
 * 주인공 한 사람(watch)에 더해 동료와 적(include)도 함께 지켜볼 수 있고, 그중 누구라도 가리면 가린 것으로 본다.
 * 아무도 움직이지 않으면 결과가 같으므로 다시 검사하지 않는다.
 * 아직 아무도 서지 않은 자리가 가려지는지도 미리 알려 준다(전투 대형을 보이는 곳에 세울 때 쓴다).
 */
export class OcclusionSystem implements Updatable, SightMap {
  private readonly occluders: Occluder[] = [];
  private readonly extras: OcclusionTarget[] = [];
  private targets: readonly OcclusionTarget[] = [];
  /** 지난번에 검사했을 때의 대상별 상태(x, z, 감춰졌는지). 달라진 것이 있을 때만 다시 검사한다. */
  private seen: number[] = [];
  private stale = true;

  constructor(private readonly towardCamera: Vec3) {}

  add(occluder: Occluder): void {
    this.occluders.push(occluder);
    this.stale = true;
  }

  /** 주로 지켜볼 대상(주인공)을 정한다. null이면 주인공 없이 함께 지켜보는 대상만 살핀다. */
  watch(target: OcclusionTarget | null): void {
    this.targets = target ? [target, ...this.extras] : [...this.extras];
    this.stale = true;
  }

  /** 주인공과 함께 지켜볼 대상을 더한다. */
  include(target: OcclusionTarget): void {
    this.extras.push(target);
    this.targets = [...this.targets, target];
    this.stale = true;
  }

  isInSight(point: Readonly<Vec2>, height: number): boolean {
    const probe: OcclusionTarget = {
      position: point,
      occlusionHeights: probeHeights(height),
      elevation: 0,
      halfWidth: PROBE_HALF_WIDTH,
    };
    // 옅어지는 것뿐 아니라 통이나 울타리처럼 옅어지지 않고 몸을 가리는 것도 피한다.
    return !this.occluders.some((occluder) =>
      (occluder.hides ?? occluder.occludes).call(occluder, probe, this.towardCamera),
    );
  }

  update(_dt = 0): void {
    if (!this.changed()) return;
    const { targets, towardCamera } = this;
    for (const occluder of this.occluders) {
      let covering = false;
      for (const target of targets) {
        if (!target.hidden && occluder.occludes(target, towardCamera)) {
          covering = true;
          break;
        }
      }
      occluder.setOccluding(covering);
    }
  }

  /** 지난 검사 뒤로 누가 움직였거나 나타나고 사라졌는지 보고, 지금 상태를 기억해 둔다. */
  private changed(): boolean {
    let changed = this.stale;
    this.stale = false;
    const { targets, seen } = this;
    if (seen.length !== targets.length * 3) {
      seen.length = targets.length * 3;
      changed = true;
    }
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i]!;
      const hidden = target.hidden ? 1 : 0;
      const { x, z } = target.position;
      const at = i * 3;
      if (seen[at] !== x || seen[at + 1] !== z || seen[at + 2] !== hidden) {
        seen[at] = x;
        seen[at + 1] = z;
        seen[at + 2] = hidden;
        changed = true;
      }
    }
    return changed;
  }
}
