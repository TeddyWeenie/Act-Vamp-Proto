import type { CollisionSpace, DestinationProvider, GroundPicker, WalkwayMap } from '../capabilities';
import type { PointerInput } from '../input';
import { findPath } from '../logic/pathfind';
import type { Vec2 } from '../logic/view';
import type { MoveIntent, MoveSource } from './controller';

/** 이 거리 안으로 들어오면 도착한 것으로 본다. */
const ARRIVE_DISTANCE = 0.06;
/** 거쳐 가는 점은 이만큼 가까워지면 다음 점으로 넘어간다. 꺾이는 곳에서 멈칫하지 않게 한다. */
const PASS_DISTANCE = 0.25;

/** 바닥을 클릭하면 건물과 소품을 돌아 그곳까지 걸어간다. */
export class PointerMove implements MoveSource, DestinationProvider {
  /** 남은 길. 마지막 점이 클릭한 곳이다. */
  private route: Vec2[] = [];

  constructor(
    private readonly input: PointerInput,
    private readonly picker: GroundPicker,
    private readonly space: CollisionSpace & WalkwayMap,
    /** 걷는 사람의 발밑 반지름. 이만큼 벽에서 떨어진 길을 찾는다. */
    private readonly radius: number,
  ) {}

  get destination(): Readonly<Vec2> | null {
    return this.route[this.route.length - 1] ?? null;
  }

  moveIntent(from: Readonly<Vec2>): MoveIntent | null {
    const click = this.input.takePointer();
    if (click) {
      const picked = this.picker.pickGround(click.ndcX, click.ndcY);
      if (picked) {
        const target = this.space.clamp(picked);
        this.route = findPath(
          from,
          target,
          this.radius,
          (point, radius) => this.space.isClear(point, radius),
          (point, radius) => this.space.isWalkable(point, radius),
        );
      }
    }

    while (this.route.length > 0) {
      const next = this.route[0]!;
      const dx = next.x - from.x;
      const dz = next.z - from.z;
      const remaining = Math.hypot(dx, dz);
      const last = this.route.length === 1;
      if (remaining < (last ? ARRIVE_DISTANCE : PASS_DISTANCE)) {
        this.route.shift();
        continue;
      }
      return { dir: { x: dx / remaining, z: dz / remaining }, maxDistance: last ? remaining : Infinity };
    }
    return null;
  }

  stop(): void {
    this.route = [];
  }
}
