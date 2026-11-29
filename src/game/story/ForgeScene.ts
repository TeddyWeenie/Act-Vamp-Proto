import type { Campaign } from '../../story/Campaign';
import type { StoryScene } from './scene';
import type { ForgeDesk, ForgeScreen } from './screens';

/** 여정을 기록해 두는 곳(저장 칸). */
export interface JourneyRecorder {
  save(campaign: Campaign): void;
}

/**
 * 대장간 화면을 여는 장면. 플레이어가 화면을 닫으면 끝나고, 그때 바뀐 장비와 물자를 저장한다.
 */
export class ForgeScene implements StoryScene {
  private done = false;

  constructor(
    private readonly screen: ForgeScreen,
    private readonly desk: ForgeDesk,
    private readonly campaign: Campaign,
    private readonly recorder: JourneyRecorder,
  ) {}

  get finished(): boolean {
    return this.done;
  }

  begin(): void {
    this.done = false;
    this.screen.open(this.desk, () => {
      this.recorder.save(this.campaign);
      this.done = true;
    });
  }

  update(_dt: number): void {}

  next(): StoryScene | null {
    return null;
  }
}
