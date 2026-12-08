import { BalanceStore, browserStorage } from './balance/BalanceStore';
import type { DebugProbe } from './game/DebugProbe';
import { GameFactory } from './game/GameFactory';
import { QuarterStaging } from './game/staging/QuarterStaging';
import type { Staging } from './game/staging/Staging';
import { IsoStaging } from './game/staging/IsoStaging';
import { TopStaging } from './game/staging/TopStaging';
import { TOWN_TOP_PROPS } from './data/town';
import { DEFAULT_FORMATION, ISO_FORMATION } from './game/logic/formation';
import { Chapter1Story } from './game/story/Chapter1Story';
import type { Story } from './game/story/Story';
import type { TitleScreen } from './game/story/screens';
import { AutoContinue } from './ui/AutoContinue';
import { SAVE_LIMITS } from './data/save';
import { SaveCodec } from './progress/SaveCodec';
import { SaveSlot } from './progress/SaveSlot';
import { defaultSaveStore } from './progress/SaveStore';
import { BalanceBadge } from './ui/BalanceBadge';
import { BattleView } from './ui/BattleView';
import { CurtainView } from './ui/CurtainView';
import { DialogueView } from './ui/DialogueView';
import { EndingView } from './ui/EndingView';
import { ForgeView } from './ui/ForgeView';
import { JournalView } from './ui/JournalView';
import { PromptView } from './ui/PromptView';
import { QuestView } from './ui/QuestView';
import { ResultView } from './ui/ResultView';
import { FrontTitleView } from './ui/FrontTitleView';
import { PauseView } from './ui/PauseView';
import { SettingsView } from './ui/SettingsView';
import { MusicHold } from './audio/MusicHold';
import { SilentSoundtrack, type Soundtrack } from './audio/Soundtrack';
import { SoundSystem } from './audio/SoundSystem';
import { UiSounds } from './audio/UiSounds';
import { GameSettings } from './settings/GameSettings';
import type { Game } from './game/Game';
import { AtmosphereLook } from './render/AtmosphereLook';
import { CartoonSceneLook } from './render/CartoonSceneLook';
import { FlatLook } from './render/FlatLook';
import { InkLook } from './render/InkLook';
import type { SceneLook } from './render/look';

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const screens = document.querySelector<HTMLElement>('#ui')!;

const params = new URLSearchParams(location.search);

// 설정(음량, 화면 흔들림)은 브라우저에 남겨 다음에 켤 때도 그대로다.
const settings = new GameSettings(browserStorage());
// 소리: 소리를 낼 수 없는 브라우저에서는 조용히 넘어간다. 효과음은 게임을 불러오는 동안 뒤에서 받아 둔다.
const system = typeof AudioContext === 'undefined' ? null : new SoundSystem();
if (system) {
  settings.watch((state) => system.apply(state));
  void system.preload();
}
// 첫 화면이 떠 있는 동안은 타이틀 곡을 틀고, 이야기가 바란 곡(마을)은 첫 화면을 닫을 때 튼다.
const score = new MusicHold(system ?? (new SilentSoundtrack() as Soundtrack));
new UiSounds(score, screens);
let game: Game | null = null;

// 설정 창을 먼저 붙여서 Esc를 가장 먼저 받게 한다(설정 → 일시 정지 → 첫 화면 순).
const settingsView = new SettingsView(screens, settings, () => score.cue('hitFlesh'));
const pause = new PauseView(screens, {
  paused: (paused) => {
    game?.setPaused(paused);
    system?.setDucked(paused);
  },
  settings: (done) => settingsView.open(done),
});
// ?title=off를 붙이면 첫 화면 없이 바로 마을에서 시작한다(확인용).
const skipTitle = params.get('title') === 'off';
const front = skipTitle
  ? null
  : new FrontTitleView(screens, {
      awake: () => score.cue('whoosh'),
      settings: (done) => settingsView.open(done),
      start: () => {
        score.release();
        game?.setPaused(false);
        pause.enable();
      },
    });
if (front) score.hold('title');
// 기본은 50도로 내려다보고 45도 돌린 아이소메트릭 시점. &pitch=45처럼 내려다보는 각도를 바꿔 볼 수 있고,
// ?view=top을 붙이면 돌리지 않은 예전 탑뷰, ?view=quarter를 붙이면 더 예전의 45도 쿼터뷰로 비교해 볼 수 있다.
// 기본 화면은 "같은 빛과 같은 공기"를 덧입힌다: 그늘에서 어두워지는 캐릭터, 화면 전체 렌즈 효과, 빛 입자, 앞쪽 소품.
// ?air=off를 붙이면 그 효과와 소품을 빼고 비교해 볼 수 있다.
const air = params.get('air') !== 'off';
const staging = createStaging(params, air);
// 기본은 종이 오리기 화풍에 맞춰 테두리 선 없이 텍스처 색을 그대로 쓰는 화면.
// ?look=ink는 건물에 테두리 선을 두른 화면, ?look=cartoon은 카툰 렌더링 화면으로 비교해 볼 수 있다.
const base = createLook(params, staging.heroHeight);
const look = air ? new AtmosphereLook(base, staging.bounds) : base;

// 이야기는 기본 구도(아이소메트릭)와 탑뷰가 함께 쓰는 광장 자리에 맞춰 놓았다. 예전 쿼터뷰는 비교용이라 빈 마을만 보여 준다.
const story = params.get('view') === 'quarter' ? null : createStory(screens, front ?? new AutoContinue());

// 전투 밸런스 시뮬레이터(/balance)에서 「게임에 적용」한 수치가 있으면 그 수치로 싸운다(data/party.ts가 켜질 때 읽음).
// 그때는 구석에 작게 알려 주고, 다른 탭에서 새로 적용하면 새로 고침하라고 알려 준다.
const balance = new BalanceStore(browserStorage());
new BalanceBadge(screens, balance, balance.hasOverride);

new GameFactory(canvas, look, staging, story, {
  sound: score,
  shakeAllowed: () => settings.current.shake,
})
  .create()
  .then(({ game: assembled, debug }) => {
    game = assembled;
    // 첫 화면 뒤에서 마을을 그려 두되, 걷히기 전까지 시간은 흐르지 않는다.
    assembled.setPaused(front !== null);
    assembled.start();
    if (front) front.markReady();
    else pause.enable();
    if (params.has('debug')) {
      (window as unknown as { __game: DebugProbe }).__game = debug;
    }
  })
  .catch((error: unknown) => {
    console.error(error);
    front?.fail('불러오지 못했어요. 새로 고침해 주세요.');
  });

function createStaging(query: URLSearchParams, withProps: boolean): Staging {
  if (query.get('view') === 'quarter') return new QuarterStaging();
  const pitch = Number(query.get('pitch'));
  const elevation = pitch >= 30 && pitch <= 80 ? pitch : undefined;
  const props = withProps ? TOWN_TOP_PROPS : [];
  if (query.get('view') === 'top') return new TopStaging(elevation, props);
  return new IsoStaging(elevation, props);
}

function createStory(parent: HTMLElement, title: TitleScreen): Story {
  return new Chapter1Story(
    {
      quest: new QuestView(parent, 'CHAPTER 1 · 재의 종소리'),
      prompt: new PromptView(parent),
      dialogue: new DialogueView(parent),
      battle: new BattleView(parent),
      result: new ResultView(parent),
      forge: new ForgeView(parent),
      ending: new EndingView(parent),
      journal: new JournalView(parent),
      // 저장한 여정의 요약은 첫 화면의 "이어서 하기"에 붙는다.
      title,
      // 막은 다른 화면보다 나중에 붙여서 맨 위에 덮이게 한다.
      curtain: new CurtainView(parent),
    },
    // 전투 대형은 아군이 왼쪽, 적이 오른쪽에 선다(2026-11-28 확정).
    // 아이소메트릭 시점에서는 땅의 축에 맞춰 45도 틀어, 아군은 왼쪽 위에서 앞-오른쪽을 보고 적은 오른쪽 아래에 선다(2026-12-06).
    params.get('view') === 'top' ? DEFAULT_FORMATION : ISO_FORMATION,
    new SaveSlot(new SaveCodec(SAVE_LIMITS), defaultSaveStore()),
    // 새로운 여정: 저장을 지운 뒤 처음 화면부터 다시 불러온다.
    () => location.reload(),
  );
}

function createLook(query: URLSearchParams, heroHeight: number): SceneLook {
  switch (query.get('look')) {
    case 'cartoon':
      return new CartoonSceneLook(heroHeight);
    case 'ink':
      return new InkLook(heroHeight);
    default:
      return new FlatLook();
  }
}
