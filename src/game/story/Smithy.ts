import type { Updatable } from '../capabilities';
import type { ScriptedController } from '../control/ScriptedController';
import type { Workshop } from './ForgeCounter';

/** 손님이 없을 때도 이만큼(초)마다 한 번씩 모루를 내리친다. */
const BEAT = 3.6;

/**
 * 대장장이의 망치질. 강화가 되면 바로 내리치고, 그 밖에는 일정한 박자로 혼자 두드린다.
 * 대장장이의 몸은 조종자(ScriptedController)로만 움직이므로, 어떤 그림을 쓰는지는 모른다.
 */
export class Smithy implements Workshop, Updatable {
  private time = 0;

  constructor(
    private readonly lead: ScriptedController,
    private readonly beat = BEAT,
  ) {}

  hammer(): void {
    this.time = 0;
    this.lead.attack();
  }

  update(dt: number): void {
    this.time += dt;
    if (this.time >= this.beat) this.hammer();
  }
}
