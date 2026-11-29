import {
  ARCHIVIST_AFTER,
  BATTLE_OPENING,
  DEFEAT,
  FIRST_VICTORY,
  INTRO,
  QUESTS,
  REACTOR_FIRST,
} from '../../data/chapter1';
import {
  AMBUSH_RADIUS,
  COMPANIONS,
  HERO_REACH,
  ORIN,
  QUEST_HINTS,
  REACTOR,
  SENTINELS,
} from '../../data/chapter1Scene';
import { ENCOUNTERS } from '../../data/encounters';
import { HERO_SPECS, START_SUPPLIES } from '../../data/party';
import { Campaign } from '../../story/Campaign';
import { FieldArena } from '../battle/Arena';
import type { Performer } from '../battle/BattleActor';
import { BattleScene } from '../battle/BattleScene';
import { ImpactDirector } from '../battle/Impact';
import { CastStrike, CloseStrike, type Reach, type StrikeStyle } from '../battle/StrikeStyle';
import type { Updatable } from '../capabilities';
import { Escort } from '../control/Escort';
import { ScriptedController } from '../control/ScriptedController';
import { Trail } from '../control/TrailFollow';
import { BattleGround } from '../entities/BattleGround';
import { CardinalHero } from '../entities/CardinalHero';
import type { Character } from '../entities/Character';
import { Prop } from '../entities/Prop';
import { StandIn } from '../entities/StandIn';
import { CardinalFacing } from '../logic/facing';
import type { FormationShape } from '../logic/formation';
import type { Vec2 } from '../logic/view';
import { Sequence } from '../Sequence';
import { ForgeWing } from './ForgeWing';
import type { JourneyRecorder } from './ForgeScene';
import { ResultScene } from './ResultScene';
import { StoryDirector, type ExploreListener } from './StoryDirector';
import { TalkScene } from './TalkScene';
import { CircleSpot, type Hotspot, type StoryScene } from './scene';
import type { Story, StoryKit, StoryScreens } from './Story';

/**
 * 제1장: 오린과의 대화와 선택, 동력로 앞의 조우, 그 자리에서 벌어지는 전투, 결과 화면, 그리고 룬 대장간(ForgeWing).
 * 누가 어디에 서는지는 data/chapter1Scene.ts가, 대사는 data/chapter1.ts가 정하고,
 * 이 클래스는 그것들을 인물·자리·장면 객체로 엮기만 한다.
 */
export class Chapter1Story implements Story, ExploreListener {
  private readonly campaign = new Campaign(HERO_SPECS, START_SUPPLIES);
  private escort: Escort | null = null;

  constructor(
    private readonly screens: StoryScreens,
    private readonly formation: FormationShape,
    private readonly recorder: JourneyRecorder,
  ) {}

  async stage(kit: StoryKit): Promise<Updatable> {
    const { world, hero, look, angle, space, art } = kit;

    const [fixtures, companionArt, foeArt] = await Promise.all([
      Promise.all([ORIN, REACTOR].map((fixture) => art.still(fixture.image, fixture.height))),
      Promise.all(COMPANIONS.map((spec) => art.create(spec.sheet, 'frontIdle'))),
      Promise.all(SENTINELS.map((spec) => art.create(spec.sheet, 'idle'))),
    ]);
    [ORIN, REACTOR].forEach((fixture, i) => world.add(new Prop(fixtures[i]!, fixture.site, look)));

    // 공격 방식: 근접형은 달려가서 때리고, 원거리형은 룬 탄을 쏜다.
    const styles: Readonly<Record<Reach, StrikeStyle>> = {
      close: new CloseStrike(),
      far: new CastStrike(kit.effects),
    };
    // 동료와 적도 건물이나 나무 뒤에 서면 그것이 옅어져서, 전투 대형이 가려지지 않는다.
    const enter = (body: Character<string>, lead: ScriptedController, reach: Reach): Performer => {
      world.add(body);
      kit.sight.include(body);
      return { body, lead, style: styles[reach] };
    };
    const facing = () => new CardinalFacing(angle.azimuth);
    const companions = COMPANIONS.map((spec, i) => {
      const lead = new ScriptedController();
      const body = new CardinalHero(companionArt[i]!, spec.body, space, lead, spec.start, facing());
      return { ...enter(body, lead, spec.reach), id: spec.id, lag: spec.lag };
    });
    const foes = SENTINELS.map((spec, i) => {
      const lead = new ScriptedController();
      return enter(new StandIn(foeArt[i]!, spec.body, space, lead, spec.start, facing()), lead, spec.reach);
    });
    // 적은 첫 선택을 마친 뒤에 나타난다.
    for (const foe of foes) foe.body.setVisible(false);
    // 동료는 오린을 보고 서 있다.
    for (const companion of companions)
      companion.body.turnTo(this.toward(companion.body.position, ORIN.site));

    const escort = new Escort(new Trail(hero), companions);
    this.escort = escort;
    const arena = new FieldArena(kit.focus, kit.lens, world.add(new BattleGround()), {
      elevation: angle.elevation,
      viewHeight: kit.viewHeight,
    });

    // 전투 수치의 순서(리시엔, 볼프, 에다)에 맞춰 몸을 짝짓는다.
    const allies = this.campaign.party.map((member): Performer =>
      member.id === HERO_SPECS[0]!.id
        ? { body: hero, lead: kit.heroLead, style: styles[HERO_REACH] }
        : companions.find((companion) => companion.id === member.id)!,
    );

    const impact = new ImpactDirector(kit.effects, kit.freeze, kit.lens);
    const { dialogue, result, battle } = this.screens;
    const firstBattle = (): StoryScene =>
      new BattleScene(
        {
          campaign: this.campaign,
          encounter: ENCOUNTERS.sentinels,
          cast: { allies, foes },
          ground: space,
          sight: kit.sight,
          shape: this.formation,
          arena,
          impact,
          screen: battle,
          projector: kit.lens,
          opening: BATTLE_OPENING[1],
        },
        (won) =>
          won
            ? new ResultScene(result, {
                title: FIRST_VICTORY.title,
                heading: FIRST_VICTORY.heading,
                body: FIRST_VICTORY.body,
                note: FIRST_VICTORY.reward,
                button: '계속',
              })
            : new ResultScene(
                result,
                {
                  title: DEFEAT.title,
                  heading: DEFEAT.heading,
                  body: DEFEAT.body,
                  note: DEFEAT.note,
                  button: '다시 도전',
                },
                firstBattle,
              ),
      );

    const talkToOrin = (): StoryScene => {
      hero.turnTo(this.toward(hero.position, ORIN.site));
      const stage = this.campaign.stage;
      if (stage !== 0) return new TalkScene(dialogue, [ARCHIVIST_AFTER[stage as 1 | 2 | 3]]);
      return new TalkScene(dialogue, INTRO, (choice) => {
        if (choice && this.campaign.choose(choice.id)) {
          for (const foe of foes) foe.body.setVisible(true);
        }
        return null;
      });
    };

    const hotspots: Hotspot[] = [
      new CircleSpot({ centre: ORIN.site, radius: ORIN.talkRadius, prompt: ORIN.prompt, open: talkToOrin }),
      new CircleSpot({
        centre: this.centreOf(SENTINELS.map((spec) => spec.start)),
        radius: AMBUSH_RADIUS,
        prompt: null,
        when: () => this.campaign.stage === 1,
        open: () => new TalkScene(dialogue, REACTOR_FIRST, firstBattle),
      }),
    ];

    const forge = await new ForgeWing(this.campaign, this.screens, this.recorder, escort).stage(kit);
    hotspots.push(...forge.hotspots);

    const director = new StoryDirector(
      { hero, control: kit.control, player: kit.player, scripted: kit.heroLead },
      hotspots,
      kit.input,
      this.screens.prompt,
      this,
    );
    return new Sequence([director, escort, forge.frame]);
  }

  /** 탐색으로 돌아올 때마다: 할 일 표시를 고치고, 동료가 합류한 뒤라면 다시 따라오게 한다. */
  exploring(): void {
    const stage = this.campaign.stage;
    const quest = QUESTS[Math.min(stage, QUESTS.length - 1)]!;
    this.screens.quest.show({ ...quest, hint: QUEST_HINTS[stage] });
    if (stage >= 1) this.escort?.follow();
  }

  private toward(from: Readonly<Vec2>, to: Readonly<Vec2>): Vec2 {
    return { x: to.x - from.x, z: to.z - from.z };
  }

  private centreOf(points: readonly Vec2[]): Vec2 {
    return {
      x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
      z: points.reduce((sum, p) => sum + p.z, 0) / points.length,
    };
  }
}
