import type { Line } from '../../data/chapter1';
import type { ActorSpec } from '../../data/chapter1Scene';
import type { FigureClip } from '../../data/sprites';
import { ENCOUNTERS, type EncounterSpec } from '../../data/encounters';
import { giftMark, metMark, RIVERSIDE, RIVERSIDE_MARK, TOWNSFOLK, type FolkSpec } from '../../data/townsfolk';
import type { Campaign } from '../../story/Campaign';
import type { Performer } from '../battle/BattleActor';
import type { StrikeStyle } from '../battle/StrikeStyle';
import { ScriptedController } from '../control/ScriptedController';
import { StandIn, type StandInOptions } from '../entities/StandIn';
import { CardinalFacing } from '../logic/facing';
import type { JourneyRecorder } from './journey';
import { ResultScene } from './ResultScene';
import type { StoryKit } from './Story';
import { TalkScene } from './TalkScene';
import { CircleSpot, type Hotspot, type StoryScene } from './scene';
import type { DialogueScreen, ResultScreen } from './screens';
import { standBystander } from './bystander';

/** 마을 쪽에서 쓰는 화면들. */
export interface VillageScreens {
  readonly dialogue: DialogueScreen;
  readonly result: ResultScreen;
}

/** 이야기 쪽이 빌려주는 전투 여는 방법. 이기면 won이 다음 장면을 정한다. */
export type OpenFight = (
  encounter: EncounterSpec,
  cast: readonly Performer[],
  opening: string,
  won: () => StoryScene | null,
) => StoryScene;

/** 무대에 올린 마을 사람들: 말을 거는 자리와 곁가지 전투 자리, 그리고 진행에 맞춰 적을 세우고 치우는 일. */
export interface StagedVillage {
  readonly hotspots: readonly Hotspot[];
  /** 탐색으로 돌아올 때마다 부른다. 곁가지 전투의 적을 열려 있을 때만 세워 둔다. */
  refresh(): void;
}

/**
 * 회색종 마을의 주민 넷과 물레방앗간 서쪽 빈터의 곁가지 전투를 무대에 올린다.
 * 주민은 진행 단계마다 다른 이야기를 하고, 처음 만나면(또는 조건을 채우면) 한 번만 선물을 준다.
 * 누가 어디서 무슨 말을 하는지는 data/townsfolk.ts가 정하고, 이 클래스는 그것을 자리와 장면으로 엮는다.
 */
export class VillageWing {
  constructor(
    private readonly campaign: Campaign,
    private readonly screens: VillageScreens,
    private readonly recorder: JourneyRecorder,
  ) {}

  /** strikeFor는 적마다 공격 방식을 정한다(그 적의 공격 그림에 맞는 박자). */
  async stage(
    kit: StoryKit,
    fight: OpenFight,
    strikeFor: (spec: ActorSpec<FigureClip>) => StrikeStyle,
    standFor: (spec: ActorSpec<FigureClip>) => StandInOptions = () => ({}),
  ): Promise<StagedVillage> {
    const { world, art, space, hero, angle } = kit;
    const [people, foeArt] = await Promise.all([
      // 주민은 집 앞에서 광장 쪽(가운데)을 보고 선다.
      Promise.all(TOWNSFOLK.map((folk) => standBystander(kit, folk, { x: 0, z: 0 }))),
      Promise.all(RIVERSIDE.foes.map((spec) => art.create(spec.sheet, 'idle'))),
    ]);

    const foes: Performer[] = RIVERSIDE.foes.map((spec, i) => {
      const lead = new ScriptedController();
      const body = world.add(
        new StandIn(
          foeArt[i]!,
          spec.body,
          space,
          lead,
          spec.start,
          new CardinalFacing(angle.azimuth),
          standFor(spec),
        ),
      );
      kit.sight.include(body);
      return { body, lead, style: strikeFor(spec) };
    });
    const refresh = (): void => {
      for (const foe of foes) foe.body.setVisible(this.riversideOpen());
    };
    refresh();

    const talkTo = (folk: FolkSpec): StoryScene => {
      hero.turnTo({ x: folk.site.x - hero.position.x, z: folk.site.z - hero.position.z });
      // 말을 걸면 주민도 리시엔 쪽을 돌아본다.
      people[TOWNSFOLK.indexOf(folk)]?.turnTo({
        x: hero.position.x - folk.site.x,
        z: hero.position.z - folk.site.z,
      });
      return new TalkScene(this.screens.dialogue, this.lines(folk));
    };

    const riverside = (): StoryScene =>
      new TalkScene(this.screens.dialogue, RIVERSIDE.lines, () =>
        fight(ENCOUNTERS.riverside, foes, RIVERSIDE.opening, () => {
          this.campaign.mark(RIVERSIDE_MARK);
          this.recorder.save(this.campaign);
          refresh();
          return new ResultScene(this.screens.result, { ...RIVERSIDE.result, button: '계속' });
        }),
      );

    const hotspots: Hotspot[] = [
      ...TOWNSFOLK.map(
        (folk) =>
          new CircleSpot({
            centre: folk.site,
            radius: folk.talkRadius,
            prompt: folk.prompt,
            open: () => talkTo(folk),
          }),
      ),
      new CircleSpot({
        centre: this.centreOf(RIVERSIDE.foes.map((spec) => spec.start)),
        radius: RIVERSIDE.radius,
        prompt: null,
        when: () => this.riversideOpen(),
        open: riverside,
      }),
    ];
    return { hotspots, refresh };
  }

  /**
   * 주민이 지금 할 말. 처음 만났거나 선물을 받을 조건을 채웠으면 그 자리에서 적어 두고 저장한다.
   * 대화를 읽는 도중 창을 닫아도 선물은 이미 받은 것으로 친다.
   */
  lines(folk: FolkSpec): readonly Line[] {
    const stage = Math.min(this.campaign.stage, 3) as 0 | 1 | 2 | 3;
    const lines: Line[] = [...folk.talk[stage]];
    let changed = this.campaign.mark(metMark(folk.id));
    const gift = folk.gift;
    if (gift && (!gift.needs || this.campaign.has(gift.needs)) && this.campaign.mark(giftMark(folk.id))) {
      this.campaign.supplies.add(gift.supplies);
      lines.push(gift.line);
      changed = true;
    }
    if (changed) this.recorder.save(this.campaign);
    return lines;
  }

  /** 곁가지 전투는 첫 선택 뒤부터 보스 전까지, 아직 이기지 않았을 때만 열린다. */
  private riversideOpen(): boolean {
    const { stage } = this.campaign;
    return stage >= 1 && stage <= 2 && !this.campaign.has(RIVERSIDE_MARK);
  }

  private centreOf(points: readonly { readonly x: number; readonly z: number }[]) {
    return {
      x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
      z: points.reduce((sum, p) => sum + p.z, 0) / points.length,
    };
  }
}
