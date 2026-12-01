import type { TitleContent, TitlePick, TitleScreen } from '../game/story/screens';

/** 첫 화면을 건너뛸 때(?title=off) 저장한 여정을 묻지 않고 바로 이어 한다. */
export class AutoContinue implements TitleScreen {
  present(_content: TitleContent, onPick: (pick: TitlePick) => void): void {
    onPick('continue');
  }
}
