import type { StoryScene } from './scene';
import type { TitleContent, TitlePick, TitleScreen } from './screens';

/**
 * 저장한 여정이 있을 때 처음에 뜨는 장면. 이어서 할지 처음부터 할지 고르면 끝나고, 고른 대로 onPick을 부른다.
 * 고른 뒤에는 탐색으로 돌아간다.
 */
export class TitleScene implements StoryScene {
  private picked = false;

  constructor(
    private readonly screen: TitleScreen,
    private readonly content: TitleContent,
    private readonly onPick: (pick: TitlePick) => void,
  ) {}

  get finished(): boolean {
    return this.picked;
  }

  begin(): void {
    this.picked = false;
    this.screen.present(this.content, (pick) => {
      this.onPick(pick);
      this.picked = true;
    });
  }

  update(_dt: number): void {}

  next(): StoryScene | null {
    return null;
  }
}
