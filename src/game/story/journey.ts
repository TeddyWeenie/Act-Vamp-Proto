import type { SaveData } from '../../progress/SaveCodec';
import type { Campaign } from '../../story/Campaign';

/** 여정을 기록해 두는 곳(저장 칸). */
export interface JourneyRecorder {
  save(campaign: Campaign): void;
}

/** 기록에 더해, 저장한 여정을 들여다보고 불러오고 지울 수 있는 곳. 실제로는 SaveSlot이다. */
export interface JourneyArchive extends JourneyRecorder {
  /** 믿을 수 있는 저장이 있으면 그 내용, 없으면 null. */
  peek(): SaveData | null;
  /** 저장한 여정을 campaign에 덮는다. 저장이 없으면 false. */
  restore(campaign: Campaign): boolean;
  clear(): void;
}
