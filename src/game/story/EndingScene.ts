import type { StoryScene } from './scene';
import type { EndingContent, EndingPick, EndingScreen } from './screens';

/** 결말 화면에서 고른 것마다 이어질 일. */
export interface EndingRoutes {
  /** 수첩 보기. 수첩을 닫으면 결말 화면으로 돌아온다. */
  journal(back: () => StoryScene): StoryScene;
  /** 처음부터 다시. 저장을 지우고 새 여정을 연다. */
  restart(): void;
}

/** 장을 마쳤을 때의 결말 화면. 마을로 돌아가면 탐색이 이어지고, 결말은 나중에 다시 볼 수 있다. */
export class EndingScene implements StoryScene {
  private pick: EndingPick | null = null;

  constructor(
    private readonly screen: EndingScreen,
    private readonly content: EndingContent,
    private readonly routes: EndingRoutes,
  ) {}

  get finished(): boolean {
    return this.pick !== null;
  }

  begin(): void {
    this.pick = null;
    this.screen.present(this.content, (pick) => {
      this.pick = pick;
    });
  }

  update(_dt: number): void {}

  next(): StoryScene | null {
    if (this.pick === 'journal') return this.routes.journal(() => this);
    if (this.pick === 'restart') this.routes.restart();
    return null;
  }
}
