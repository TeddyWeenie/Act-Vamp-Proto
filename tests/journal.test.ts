import { describe, expect, it } from 'vitest';
import { LORE, QUESTS } from '../src/data/chapter1';
import { CHRONICLE, ENDING_ART, GUIDE, PEOPLE } from '../src/data/journal';
import { HERO_SPECS, START_SUPPLIES } from '../src/data/party';
import { EndingScene } from '../src/game/story/EndingScene';
import { JournalBook } from '../src/game/story/JournalBook';
import { JournalScene } from '../src/game/story/JournalScene';
import { StoryDirector } from '../src/game/story/StoryDirector';
import { TitleScene } from '../src/game/story/TitleScene';
import type { StoryScene } from '../src/game/story/scene';
import type {
  EndingContent,
  EndingPick,
  EndingScreen,
  JournalPage,
  JournalScreen,
  TitlePick,
  TitleScreen,
} from '../src/game/story/screens';
import { ScriptedController } from '../src/game/control/ScriptedController';
import { SwitchController } from '../src/game/control/SwitchController';
import { Campaign } from '../src/story/Campaign';
import { Chronicle } from '../src/story/Chronicle';

const chronicle = new Chronicle(CHRONICLE);
/** 저장소에 실제로 있는 결말 그림 파일. */
const ENDING_FILES = Object.keys(import.meta.glob('../public/assets/endings/*.webp')).map((path) =>
  path.replace('../public', ''),
);

function book(campaign = new Campaign(HERO_SPECS, START_SUPPLIES)) {
  const quest = () => QUESTS[Math.min(campaign.stage, QUESTS.length - 1)]!;
  return new JournalBook(campaign, chronicle, quest, { people: PEOPLE, world: LORE, guide: GUIDE });
}

/** 펴진 쪽을 기억하고, 닫기를 테스트가 누르는 가짜 수첩 화면. */
class FakeJournal implements JournalScreen {
  pages: readonly JournalPage[] = [];
  close: (() => void) | null = null;
  open(pages: readonly JournalPage[], onClose: () => void): void {
    this.pages = pages;
    this.close = onClose;
  }
}

class FakeEnding implements EndingScreen {
  content: EndingContent | null = null;
  pick: ((pick: EndingPick) => void) | null = null;
  present(content: EndingContent, onPick: (pick: EndingPick) => void): void {
    this.content = content;
    this.pick = onPick;
  }
}

const ENDING: EndingContent = {
  chapter: '제1장',
  eyebrow: '세 개의 서약',
  heading: '진실에는 주인이 없다',
  image: ENDING_ART.wolf.image,
  caption: ENDING_ART.wolf.caption,
  body: '맺음말',
  reward: '보상',
  next: '예고',
};

describe('여정 기록', () => {
  it('아직 아무 일도 없으면 기록관을 찾아가라고 적는다', () => {
    expect(chronicle.lines({ stage: 0, choice: null })).toEqual([CHRONICLE.empty]);
  });

  it('진행할수록 한 줄씩 늘고, 고른 길의 문장이 들어간다', () => {
    expect(chronicle.lines({ stage: 1, choice: 'wolf' })).toEqual([CHRONICLE.met, CHRONICLE.choice.wolf]);
    expect(chronicle.lines({ stage: 3, choice: 'vampire' })).toEqual([
      CHRONICLE.met,
      CHRONICLE.choice.vampire,
      CHRONICLE.firstVictory,
      CHRONICLE.boss,
    ]);
  });
});

describe('여행 수첩', () => {
  it('여정 기록, 세계와 인물, 안내 세 쪽으로 엮는다', () => {
    const pages = book().pages();
    expect(pages.map((page) => page.label)).toEqual(['여정 기록', '세계와 인물', '안내']);
    expect(pages[1]!.entries.length).toBe(PEOPLE.length + LORE.length);
    expect(pages[2]!.entries.length).toBe(GUIDE.length);
  });

  it('펼 때마다 지금 할 일, 일행의 레벨과 장비, 물자를 새로 적는다', () => {
    const campaign = new Campaign(HERO_SPECS, START_SUPPLIES);
    const journal = book(campaign);
    const before = journal.pages()[0]!.entries;
    expect(before[0]!.sub).toBe(QUESTS[0].title);
    campaign.choose('vampire');
    const after = journal.pages()[0]!.entries;
    expect(after[0]!.sub).toBe(QUESTS[1].title);
    expect(after[1]!.body).toContain(CHRONICLE.choice.vampire);
    expect(after[2]!.body).toContain('리시엔 Lv.1');
    expect(after[2]!.body).toContain('가문의 레이피어 +0');
    expect(after[3]!.body).toContain(`은화 ${campaign.supplies.gold}`);
  });

  it('수첩 장면은 화면을 닫으면 끝나고, 돌아갈 장면이 있으면 그리로 간다', () => {
    const screen = new FakeJournal();
    const back: StoryScene = new JournalScene(screen, book());
    const scene = new JournalScene(screen, book(), () => back);
    scene.begin();
    expect(screen.pages.length).toBe(3);
    expect(scene.finished).toBe(false);
    screen.close!();
    expect(scene.finished).toBe(true);
    expect(scene.next()).toBe(back);
  });
});

describe('결말 화면', () => {
  it('고른 길마다 다른 결말 그림이 있다', () => {
    const images = Object.values(ENDING_ART).map((art) => art.image);
    expect(new Set(images).size).toBe(3);
    for (const image of images) expect(ENDING_FILES).toContain(image);
  });

  it('마을로 돌아가면 탐색으로, 수첩을 보면 수첩 뒤에 다시 결말로 온다', () => {
    const screen = new FakeEnding();
    const journals: (() => StoryScene)[] = [];
    let restarted = 0;
    const scene = new EndingScene(screen, ENDING, {
      journal: (back) => {
        journals.push(back);
        return new JournalScene(new FakeJournal(), book(), back);
      },
      restart: () => restarted++,
    });
    scene.begin();
    expect(screen.content).toBe(ENDING);
    screen.pick!('journal');
    expect(scene.finished).toBe(true);
    expect(scene.next()).toBeInstanceOf(JournalScene);
    expect(journals[0]!()).toBe(scene);

    scene.begin();
    expect(scene.finished).toBe(false);
    screen.pick!('explore');
    expect(scene.next()).toBeNull();
    expect(restarted).toBe(0);

    scene.begin();
    screen.pick!('restart');
    scene.next();
    expect(restarted).toBe(1);
  });
});

describe('이어하기', () => {
  it('고른 대로 알려 주고 탐색으로 돌아간다', () => {
    let onPick: ((pick: TitlePick) => void) | null = null;
    const screen: TitleScreen = { present: (_content, pick) => (onPick = pick) };
    const picks: TitlePick[] = [];
    const scene = new TitleScene(screen, { heading: '', summary: '', savedAt: '' }, (pick) =>
      picks.push(pick),
    );
    scene.begin();
    expect(scene.finished).toBe(false);
    onPick!('continue');
    expect(picks).toEqual(['continue']);
    expect(scene.finished).toBe(true);
    expect(scene.next()).toBeNull();
  });
});

describe('단축키로 여는 장면', () => {
  function setup() {
    const player = new ScriptedController();
    const scripted = new ScriptedController();
    const control = new SwitchController(player);
    const keys = { journal: false };
    const screen = new FakeJournal();
    const director = new StoryDirector(
      { hero: { position: { x: 0, z: 0 } }, control, player, scripted },
      [],
      { takeInteract: () => false },
      { show: () => {} },
      { exploring: () => {} },
      [
        {
          taken: () => {
            const pressed = keys.journal;
            keys.journal = false;
            return pressed;
          },
          open: () => new JournalScene(screen, book()),
        },
      ],
    );
    return { director, keys, screen };
  }

  it('탐색 중에 누르면 수첩이 열리고, 닫으면 탐색으로 돌아온다', () => {
    const { director, keys, screen } = setup();
    keys.journal = true;
    director.update(0.1);
    expect(director.busy).toBe(true);
    expect(screen.pages.length).toBe(3);
    screen.close!();
    director.update(0.1);
    expect(director.busy).toBe(false);
  });

  it('장면이 도는 동안 누른 것은 쌓이지 않는다', () => {
    const { director, keys, screen } = setup();
    // 끝나지 않는 장면(대화 같은 것)이 도는 중이다.
    director.open({ finished: false, begin: () => {}, update: () => {}, next: () => null });
    keys.journal = true;
    director.update(0.1);
    expect(keys.journal).toBe(false);
    expect(screen.close).toBeNull();
  });
});
