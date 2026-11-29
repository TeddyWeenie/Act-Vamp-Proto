import type { JournalBook } from './JournalBook';
import type { StoryScene } from './scene';
import type { JournalScreen } from './screens';

/** 여행 수첩을 펴 두는 장면. 닫으면 끝나고, 그다음 장면이 있으면 이어 간다. */
export class JournalScene implements StoryScene {
  private closed = false;

  constructor(
    private readonly screen: JournalScreen,
    private readonly book: JournalBook,
    private readonly after: () => StoryScene | null = () => null,
  ) {}

  get finished(): boolean {
    return this.closed;
  }

  begin(): void {
    this.closed = false;
    this.screen.open(this.book.pages(), () => {
      this.closed = true;
    });
  }

  update(_dt: number): void {}

  next(): StoryScene | null {
    return this.after();
  }
}
