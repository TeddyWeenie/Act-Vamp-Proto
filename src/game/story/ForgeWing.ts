import { SMITH_GREETING } from '../../data/chapter1';
import { FORGE_RULES } from '../../data/forge';
import {
  FORGE_DOOR,
  FORGE_EXIT,
  FORGE_INSIDE,
  FORGE_PROPS,
  FORGE_ROOM,
  FORGE_VIEW,
  SMITH_SPOT,
} from '../../data/forgeScene';
import { NPC_SHEETS } from '../../data/sprites';
import { Forge } from '../../progress/Forge';
import type { Campaign } from '../../story/Campaign';
import type { Updatable } from '../capabilities';
import { ScriptedController } from '../control/ScriptedController';
import { Prop } from '../entities/Prop';
import { StandIn } from '../entities/StandIn';
import { CardinalFacing } from '../logic/facing';
import type { Vec2 } from '../logic/view';
import { ForgeCounter } from './ForgeCounter';
import { ForgeScene } from './ForgeScene';
import type { JourneyRecorder } from './journey';
import { PassageScene } from './PassageScene';
import { Smithy } from './Smithy';
import type { StoryKit } from './Story';
import { TalkScene } from './TalkScene';
import { CircleSpot, type Hotspot, type StoryScene } from './scene';
import type { CurtainScreen, DialogueScreen, ForgeScreen } from './screens';

/** 대장간에서 쓰는 화면들. */
export interface ForgeWingScreens {
  readonly dialogue: DialogueScreen;
  readonly curtain: CurtainScreen;
  readonly forge: ForgeScreen;
}

/** 문을 지난 뒤 일행을 새 자리에 다시 세우는 것(Escort). */
export interface PartyRegroup {
  regroup(spots: readonly Readonly<Vec2>[]): void;
}

/** 무대에 올린 대장간: 들어가고 나오고 말을 거는 자리와, 매 프레임 돌릴 것(대장장이의 망치질). */
export interface StagedWing {
  readonly hotspots: readonly Hotspot[];
  readonly frame: Updatable;
}

/**
 * 룬 대장간 한 채를 무대에 올린다: 마을에서 멀리 떨어진 곳에 방을 세우고, 소품과 대장장이를 두고,
 * 마을 쪽 문과 방 쪽 문간을 이어 준다. 대장장이에게 말을 걸면 인사를 나눈 뒤 강화 화면이 열리고,
 * 화면을 닫으면 여정을 저장한다. 배치는 data/forgeScene.ts, 인사말은 data/chapter1.ts가 정한다.
 */
export class ForgeWing {
  constructor(
    private readonly campaign: Campaign,
    private readonly screens: ForgeWingScreens,
    private readonly recorder: JourneyRecorder,
    private readonly party: PartyRegroup,
  ) {}

  async stage(kit: StoryKit): Promise<StagedWing> {
    const { world, art, look, space, hero, focus, lens } = kit;
    const [room, props, smithArt] = await Promise.all([
      kit.rooms.room(FORGE_ROOM),
      Promise.all(
        FORGE_PROPS.map(
          async (placement) => new Prop(await art.still(placement.image, placement.height), placement, look),
        ),
      ),
      art.create(NPC_SHEETS.greta, 'idle'),
    ]);
    // 방을 먼저 올려야 그 안에 서는 대장장이가 걸을 수 있는 구역 안에 선다.
    world.add(room);
    for (const prop of props) world.add(prop);
    const lead = new ScriptedController();
    const smith = world.add(
      new StandIn(
        smithArt,
        SMITH_SPOT.body,
        space,
        lead,
        SMITH_SPOT.start,
        new CardinalFacing(kit.angle.azimuth),
        // 3D로 렌더한 네 대각선 대기·망치질 그림을 바라보는 쪽대로 쓴다.
        { diagonalArt: true },
      ),
    );
    // 대장장이는 문으로 들어오는 사람 쪽을 보고 선다.
    smith.turnTo({
      x: FORGE_INSIDE.hero.x - SMITH_SPOT.start.x,
      z: FORGE_INSIDE.hero.z - SMITH_SPOT.start.z,
    });
    const smithy = new Smithy(lead);
    const counter = new ForgeCounter(this.campaign, new Forge(FORGE_RULES), {
      // 강화가 되면 대장장이가 망치를 내리치고 쇠 울리는 소리가 난다.
      hammer: () => {
        smithy.hammer();
        kit.sound.cue('forge');
      },
    });
    const { dialogue, curtain, forge } = this.screens;

    const cross = (
      to: Readonly<Vec2>,
      facing: Readonly<Vec2>,
      companions: readonly Vec2[],
      view: Vec2 | null,
    ) =>
      new PassageScene(curtain, () => {
        hero.placeAt(to);
        hero.turnTo(facing);
        this.party.regroup(companions);
        if (view) focus.hold(view);
        else focus.release();
        lens.cutTo(focus.position);
      });

    const talk = (): StoryScene => {
      hero.turnTo({ x: smith.position.x - hero.position.x, z: smith.position.z - hero.position.z });
      smith.turnTo({ x: hero.position.x - smith.position.x, z: hero.position.z - smith.position.z });
      const stage = Math.min(this.campaign.stage, 3) as 0 | 1 | 2 | 3;
      return new TalkScene(
        dialogue,
        SMITH_GREETING[stage],
        () => new ForgeScene(forge, counter, this.campaign, this.recorder),
      );
    };

    const hotspots: Hotspot[] = [
      new CircleSpot({
        centre: FORGE_DOOR.centre,
        radius: FORGE_DOOR.radius,
        prompt: null,
        open: () => cross(FORGE_INSIDE.hero, { x: 0, z: -1 }, FORGE_INSIDE.companions, FORGE_VIEW),
      }),
      new CircleSpot({
        centre: FORGE_EXIT.centre,
        radius: FORGE_EXIT.radius,
        prompt: null,
        open: () => cross(FORGE_DOOR.hero, { x: 0, z: 1 }, FORGE_DOOR.companions, null),
      }),
      new CircleSpot({
        centre: SMITH_SPOT.start,
        radius: SMITH_SPOT.talkRadius,
        prompt: SMITH_SPOT.prompt,
        open: talk,
      }),
    ];
    return { hotspots, frame: smithy };
  }
}
