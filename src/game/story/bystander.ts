import type { NpcSpec } from '../../data/chapter1Scene';
import { ScriptedController } from '../control/ScriptedController';
import { Footing } from '../entities/Footing';
import { StandIn } from '../entities/StandIn';
import { CardinalFacing } from '../logic/facing';
import type { Vec2 } from '../logic/view';
import type { StoryKit } from './Story';

/**
 * 제자리에 서 있는 마을 사람을 세운다. 그림은 3D로 렌더한 네 대각선 대기 그림을 바라보는 쪽대로 쓰고,
 * 발밑에는 소품처럼 길을 막는 칸과 그림자를 둔다. 처음에는 lookAt 쪽을 본다.
 */
export async function standBystander(
  kit: Pick<StoryKit, 'world' | 'art' | 'look' | 'space' | 'angle'>,
  spec: NpcSpec,
  lookAt: Readonly<Vec2>,
): Promise<StandIn> {
  const { world, art, look, space, angle } = kit;
  const sprite = await art.create(spec.sheet, 'idle');
  world.add(new Footing(spec.site, look));
  const radius = Math.min(spec.site.block.width, spec.site.block.depth) / 2;
  const body = world.add(
    new StandIn(
      sprite,
      { speed: 0, radius, height: spec.sheet.height },
      space,
      new ScriptedController(),
      spec.site,
      new CardinalFacing(angle.azimuth),
      { diagonalArt: true },
    ),
  );
  body.turnTo({ x: lookAt.x - spec.site.x, z: lookAt.z - spec.site.z });
  return body;
}
