import { LUCIEN_CARDINAL, type CardinalClip, type FigureClip, type SpriteSheet } from '../../data/sprites';
import {
  AFTER_BOSS,
  ARCHIVIST_AFTER,
  BATTLE_OPENING,
  DEFEAT,
  ENDING,
  FIRST_VICTORY,
  INTRO,
  LORE,
  QUESTS,
  REACTOR_CORE,
  REACTOR_FIRST,
  type Faction,
} from '../../data/chapter1';
import {
  AMBUSH_RADIUS,
  COMPANIONS,
  CORE_GATE,
  CORE_PARTY_SPOTS,
  CORE_GUARDS,
  HERO_REACH,
  ORIN,
  QUEST_HINTS,
  REACTOR,
  SENTINELS,
  type ActorSpec,
  type CompanionSpec,
} from '../../data/chapter1Scene';
import { ENCOUNTERS, type EncounterSpec } from '../../data/encounters';
import { CHRONICLE, ENDING_ART, GUIDE, PEOPLE } from '../../data/journal';
import { TOWNSFOLK } from '../../data/townsfolk';
import { BATTLE_RULES, HERO_SPECS, START_SUPPLIES } from '../../data/party';
import { Campaign } from '../../story/Campaign';
import { Chronicle } from '../../story/Chronicle';
import { FieldArena } from '../battle/Arena';
import type { Performer } from '../battle/BattleActor';
import { BattleScene } from '../battle/BattleScene';
import { ImpactDirector } from '../battle/Impact';
import { SoundingImpact } from '../../audio/SoundingImpact';
import {
  BellSlam,
  BloodMoonThrust,
  CastStrike,
  CloseStrike,
  type Reach,
  type StrikeStyle,
} from '../battle/StrikeStyle';
import type { Updatable } from '../capabilities';
import type { Soundtrack } from '../../audio/Soundtrack';
import { Escort } from '../control/Escort';
import { ScriptedController } from '../control/ScriptedController';
import { Trail } from '../control/TrailFollow';
import { BattleGround } from '../entities/BattleGround';
import { CardinalHero } from '../entities/CardinalHero';
import type { Character } from '../entities/Character';
import { Prop } from '../entities/Prop';
import { StandIn, type StandInOptions } from '../entities/StandIn';
import { impactTime, launchTime } from '../logic/animation';
import { CardinalFacing } from '../logic/facing';
import type { FormationShape } from '../logic/formation';
import type { Vec2 } from '../logic/view';
import { Sequence } from '../Sequence';
import { EndingScene } from './EndingScene';
import { ForgeWing } from './ForgeWing';
import { JournalBook } from './JournalBook';
import { JournalScene } from './JournalScene';
import type { JourneyArchive } from './journey';
import { ResultScene } from './ResultScene';
import { ScoredScene } from './ScoredScene';
import { StoryDirector, type ExploreListener } from './StoryDirector';
import { TalkScene } from './TalkScene';
import { standBystander } from './bystander';
import { TitleScene } from './TitleScene';
import { VillageWing, type StagedVillage } from './VillageWing';
import { CircleSpot, type Hotspot, type StoryScene } from './scene';
import type { QuestContent, TitleContent } from './screens';
import type { Story, StoryKit, StoryScreens } from './Story';

/**
 * 제1장: 오린과의 대화와 선택, 동력로 앞의 조우, 그 자리에서 벌어지는 전투, 결과 화면,
 * 그리고 룬 대장간(ForgeWing)과 마을 주민·곁가지 전투(VillageWing).
 * 누가 어디에 서는지는 data/chapter1Scene.ts가, 대사는 data/chapter1.ts가 정하고,
 * 이 클래스는 그것들을 인물·자리·장면 객체로 엮기만 한다.
 */
export class Chapter1Story implements Story, ExploreListener {
  private readonly campaign = new Campaign(HERO_SPECS, START_SUPPLIES, BATTLE_RULES);
  private escort: Escort | null = null;
  private village: StagedVillage | null = null;
  private sound: Soundtrack | null = null;
  private readonly book = new JournalBook(this.campaign, new Chronicle(CHRONICLE), () => this.quest(), {
    people: PEOPLE,
    folk: TOWNSFOLK.map((folk) => ({ id: folk.id, ...folk.entry })),
    world: LORE,
    guide: GUIDE,
  });

  constructor(
    private readonly screens: StoryScreens,
    private readonly formation: FormationShape,
    private readonly recorder: JourneyArchive,
    /** 저장을 지운 뒤 새 여정을 여는 방법(브라우저에서는 다시 불러오기). */
    private readonly restart: () => void,
  ) {}

  async stage(kit: StoryKit): Promise<Updatable> {
    const { world, hero, look, angle, space, art } = kit;
    this.sound = kit.sound;

    const [reactorArt, orin, companionArt, foeArt, guardArt] = await Promise.all([
      art.still(REACTOR.image, REACTOR.height),
      // 기록관은 광장 가운데(동료가 처음 서 있는 쪽)를 보고 선다.
      standBystander(kit, ORIN, { x: 0, z: 0 }),
      Promise.all(COMPANIONS.map((spec) => art.create(spec.sheet, 'frontIdle'))),
      Promise.all(SENTINELS.map((spec) => art.create(spec.sheet, 'idle'))),
      Promise.all(CORE_GUARDS.map((spec) => art.create(spec.sheet, 'idle'))),
    ]);
    world.add(new Prop(reactorArt, REACTOR.site, look));

    // 공격 방식: 근접형은 달려가서 때리고, 원거리형은 룬 탄을 쏜다.
    const styles: Readonly<Record<Reach, StrikeStyle>> = {
      close: new CloseStrike(kit.effects),
      far: new CastStrike(kit.effects),
    };
    // 키 포즈로 만든 공격 그림은 그 그림의 임팩트(발사) 칸에 맞는다. 대각선 대형(아이소메트릭)에서는 대각선 그림을,
    // 좌우 대형(탑뷰)에서는 오른쪽 그림을 쓰므로 그 그림의 시간을 본다. 대각선 네 그림은 칸 시간이 같다.
    const attackClip: CardinalClip = this.formation.axis === 'diagonal' ? 'frAttack' : 'rightAttack';
    // 볼프는 몸놀림만 먼저 시험하려고 베기 자국을 아직 붙이지 않는다.
    const companionStyle = (spec: CompanionSpec): StrikeStyle => {
      const lead = impactTime(spec.sheet.clips[attackClip]);
      if (lead === null) return styles[spec.reach];
      return spec.reach === 'close' ? new CloseStrike(null, lead) : new CastStrike(kit.effects, lead);
    };
    // 적도 대각선 대형에서는 바라보는 대각선의 키 포즈 공격 그림을 쓰므로 그 그림의 임팩트 칸에 맞춘다.
    const foeAttackClip: FigureClip = this.formation.axis === 'diagonal' ? 'frAttack' : 'attack';
    const foeLead = (sheet: SpriteSheet<FigureClip>): number | null => impactTime(sheet.clips[foeAttackClip]);
    const foeStyle = (spec: ActorSpec<FigureClip>): StrikeStyle => {
      const lead = foeLead(spec.sheet);
      if (lead === null) return styles[spec.reach];
      return spec.reach === 'close' ? new CloseStrike(kit.effects, lead) : new CastStrike(kit.effects, lead);
    };
    const heroLead = impactTime(LUCIEN_CARDINAL.clips[attackClip]);
    const heroStyle = heroLead === null ? styles[HERO_REACH] : new CloseStrike(kit.effects, heroLead);
    // 동료와 적도 건물이나 나무 뒤에 서면 그것이 옅어져서, 전투 대형이 가려지지 않는다.
    const enter = (body: Character<string>, lead: ScriptedController, style: StrikeStyle): Performer => {
      world.add(body);
      kit.sight.include(body);
      return { body, lead, style };
    };
    const facing = () => new CardinalFacing(angle.azimuth);
    const companions = COMPANIONS.map((spec, i) => {
      const lead = new ScriptedController();
      const body = new CardinalHero(companionArt[i]!, spec.body, space, lead, spec.start, facing(), {
        diagonalArt: this.formation.axis === 'diagonal',
        dashWindUp: this.formation.axis === 'diagonal' ? launchTime(spec.sheet.clips.frDash) : 0,
      });
      return { ...enter(body, lead, companionStyle(spec)), id: spec.id, lag: spec.lag };
    });
    // 적도 대각선 대형에서는 3D 렌더 기본 동작(대기·걷기·전투 대기·대쉬)을 바라보는 대각선대로 쓴다.
    const foeOptions = (spec: ActorSpec<FigureClip>): StandInOptions =>
      this.formation.axis === 'diagonal'
        ? { diagonalArt: true, dashWindUp: launchTime(spec.sheet.clips.frDash) }
        : {};
    const foes = SENTINELS.map((spec, i) => {
      const lead = new ScriptedController();
      const body = new StandIn(foeArt[i]!, spec.body, space, lead, spec.start, facing(), foeOptions(spec));
      return enter(body, lead, foeStyle(spec));
    });
    // 보스는 철퇴로 땅을 울리는 고유한 내려치기를 쓴다.
    const guards = CORE_GUARDS.map((spec, i) => {
      const lead = new ScriptedController();
      const body = new StandIn(guardArt[i]!, spec.body, space, lead, spec.start, facing(), foeOptions(spec));
      const slam = (): StrikeStyle => new BellSlam(kit.effects, foeLead(spec.sheet) ?? undefined);
      return enter(body, lead, i === 0 ? slam() : foeStyle(spec));
    });
    // 적은 첫 선택을 마친 뒤에, 보스는 핵심부에 들어갈 때 나타난다.
    for (const foe of [...foes, ...guards]) foe.body.setVisible(false);
    // 동료는 오린을 보고 서 있다.
    for (const companion of companions)
      companion.body.turnTo(this.toward(companion.body.position, ORIN.site));

    const escort = new Escort(new Trail(hero), companions);
    this.escort = escort;
    const arena = new FieldArena(kit.focus, kit.lens, world.add(new BattleGround()), {
      elevation: angle.elevation,
      viewHeight: kit.viewHeight,
      azimuth: angle.azimuth,
    });

    // 전투 수치의 순서(리시엔, 볼프, 에다)에 맞춰 몸을 짝짓는다.
    const allies = this.campaign.party.map((member): Performer =>
      member.id === HERO_SPECS[0]!.id
        ? {
            body: hero,
            lead: kit.heroLead,
            style: HERO_REACH === 'close' ? heroStyle : styles[HERO_REACH],
            // 리시엔의 고유 기술(숫자 2): 혈월 찌르기.
            skills: { skill: new BloodMoonThrust(kit.effects) },
          }
        : companions.find((companion) => companion.id === member.id)!,
    );

    // 맞는 소리는 이펙트가, 쓰러지는 소리는 손맛 연출이 함께 낸다.
    const { sound } = kit;
    const impact = new SoundingImpact(new ImpactDirector(kit.effects, kit.freeze, kit.shaker), sound);
    const { dialogue, result, battle } = this.screens;
    const fight = (
      encounter: EncounterSpec,
      cast: readonly Performer[],
      opening: string,
      won: () => StoryScene | null,
    ): StoryScene =>
      new ScoredScene(
        new BattleScene(
          {
            campaign: this.campaign,
            encounter,
            cast: { allies, foes: cast },
            ground: space,
            sight: kit.sight,
            shape: this.formation,
            azimuth: angle.azimuth,
            arena,
            impact,
            screen: battle,
            projector: kit.lens,
            opening,
          },
          (victory) => {
            // 이기든 지든 알림음을 내고 음악은 잦아든다. 탐색으로 돌아가면 마을 곡이 다시 흐른다.
            sound.cue(victory ? 'victory' : 'defeat');
            sound.music(null);
            if (!victory) {
              return new ResultScene(
                result,
                {
                  title: DEFEAT.title,
                  heading: DEFEAT.heading,
                  body: DEFEAT.body,
                  note: DEFEAT.note,
                  button: '다시 도전',
                },
                () => fight(encounter, cast, opening, won),
              );
            }
            // 이긴 뒤의 여정을 저장한다(전투 중에는 저장하지 않는다).
            this.recorder.save(this.campaign);
            return won();
          },
        ),
        sound,
        encounter.enemies.some((enemy) => enemy.boss) ? 'boss' : 'battle',
        'battleStart',
      );

    const firstBattle = (): StoryScene =>
      fight(
        ENCOUNTERS.sentinels,
        foes,
        BATTLE_OPENING[1],
        () =>
          new ResultScene(result, {
            title: FIRST_VICTORY.title,
            heading: FIRST_VICTORY.heading,
            body: FIRST_VICTORY.body,
            note: FIRST_VICTORY.reward,
            button: '계속',
          }),
      );

    /** 제1장의 끝. 고른 길에 맞는 그림과 첫 문장을 보여 주고, 마을로 돌아가거나 수첩을 보거나 처음부터 다시 할 수 있다. */
    const ending = (): StoryScene => {
      sound.music('ending');
      const choice = (this.campaign.choice ?? 'human') as Faction;
      const art = ENDING_ART[choice];
      return new EndingScene(
        this.screens.ending,
        {
          chapter: ENDING.title,
          eyebrow: ENDING.eyebrow,
          heading: ENDING.heading,
          image: art.image,
          caption: art.caption,
          body: `${ENDING.byChoice[choice]}\n${ENDING.common}`,
          reward: ENDING.reward,
          next: ENDING.next,
        },
        {
          journal: (back) => this.journal(back),
          restart: () => {
            this.recorder.clear();
            this.restart();
          },
        },
      );
    };

    const bossBattle = (): StoryScene =>
      fight(
        ENCOUNTERS.bellkeeper,
        guards,
        BATTLE_OPENING[2],
        () => new TalkScene(dialogue, AFTER_BOSS, ending),
      );

    /** 핵심부에 들어서면 봉인 안에서 종지기와 파수기가 깨어나고, 대화 뒤에 싸움이 붙는다. */
    const enterCore = (): StoryScene => {
      // 문 근처 어디서 들어가도 문지기가 일행 위에 나타나지 않도록, 일행을 문지기 앞 정해진 자리에 세운다.
      const [heroSpot, ...companionSpots] = CORE_PARTY_SPOTS;
      hero.placeAt(heroSpot!);
      escort.regroup(companionSpots);
      // 대화하는 동안 동료가 주인공 뒤로 다시 따라붙지 않게 세운다. 탐색으로 돌아오면 exploring()이 다시 따르게 한다.
      escort.halt();
      for (const guard of guards) guard.body.setVisible(true);
      for (const companion of companions)
        companion.body.turnTo(this.toward(companion.body.position, guards[0]!.body.position));
      hero.turnTo(this.toward(hero.position, guards[0]!.body.position));
      return new TalkScene(dialogue, REACTOR_CORE, bossBattle);
    };

    const talkToOrin = (): StoryScene => {
      hero.turnTo(this.toward(hero.position, ORIN.site));
      orin.turnTo(this.toward(ORIN.site, hero.position));
      const stage = this.campaign.stage;
      if (stage !== 0) return new TalkScene(dialogue, [ARCHIVIST_AFTER[stage as 1 | 2 | 3]]);
      return new TalkScene(dialogue, INTRO, (choice) => {
        if (choice && this.campaign.choose(choice.id)) {
          for (const foe of foes) foe.body.setVisible(true);
          this.recorder.save(this.campaign);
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
      new CircleSpot({
        centre: CORE_GATE.centre,
        radius: CORE_GATE.radius,
        prompt: CORE_GATE.prompt,
        when: () => this.campaign.stage === 2,
        open: enterCore,
      }),
      new CircleSpot({
        centre: CORE_GATE.centre,
        radius: CORE_GATE.radius,
        prompt: CORE_GATE.replayPrompt,
        when: () => this.campaign.stage === 3,
        open: ending,
      }),
    ];

    const forge = await new ForgeWing(this.campaign, this.screens, this.recorder, escort).stage(kit);
    hotspots.push(...forge.hotspots);

    // 집 앞의 주민들과 물레방앗간 서쪽 빈터의 곁가지 전투.
    const village = await new VillageWing(this.campaign, this.screens, this.recorder).stage(
      kit,
      fight,
      foeStyle,
      foeOptions,
    );
    this.village = village;
    hotspots.push(...village.hotspots);

    const director = new StoryDirector(
      { hero, control: kit.control, player: kit.player, scripted: kit.heroLead },
      hotspots,
      kit.input,
      this.screens.prompt,
      this,
      [{ taken: () => kit.input.takeJournal(), open: () => this.journal() }],
    );

    // 저장한 여정이 있으면 이어서 할지 먼저 묻는다.
    const saved = this.recorder.peek();
    if (saved) {
      const resume = (): void => {
        this.recorder.restore(this.campaign);
        // 첫 선택을 마쳤고 아직 첫 전투 전이면 동력로 앞의 적이 기다리고 있다.
        for (const foe of foes) foe.body.setVisible(this.campaign.stage === 1);
      };
      director.open(
        new TitleScene(this.screens.title, this.summary(saved.campaign, saved.savedAt), (pick) =>
          pick === 'continue' ? resume() : this.recorder.clear(),
        ),
      );
    }
    return new Sequence([director, escort, forge.frame]);
  }

  /** 탐색으로 돌아올 때마다: 할 일 표시를 고치고, 동료가 합류한 뒤라면 다시 따라오게 한다. */
  exploring(): void {
    this.sound?.music('town');
    this.screens.quest.show(this.quest());
    this.village?.refresh();
    if (this.campaign.stage >= 1) this.escort?.follow();
  }

  /** 지금 진행 단계의 할 일. */
  private quest(): QuestContent {
    const stage = this.campaign.stage;
    const quest = QUESTS[Math.min(stage, QUESTS.length - 1)]!;
    return { ...quest, hint: QUEST_HINTS[stage] };
  }

  /** 여행 수첩. 닫으면 back이 있으면 그 장면으로, 없으면 탐색으로 돌아간다. */
  private journal(back?: () => StoryScene): StoryScene {
    return new JournalScene(this.screens.journal, this.book, back);
  }

  /** 이어하기 화면에 적을 저장 요약. */
  private summary(
    state: { readonly stage: number; readonly party: readonly { readonly level: number }[] },
    savedAt: string,
  ): TitleContent {
    const quest = QUESTS[Math.min(state.stage, QUESTS.length - 1)]!;
    const done = state.stage >= QUESTS.length - 1;
    const when = new Date(savedAt);
    return {
      heading: '다시, 회색종 마을로',
      summary: `${done ? '제1장 완료' : `제1장 진행 중 · ${quest.title}`} · 리시엔 Lv.${state.party[0]?.level ?? 1}`,
      savedAt: Number.isNaN(when.getTime())
        ? ''
        : `${when.toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}에 저장`,
    };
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
