import type { Campaign } from '../story/Campaign';
import type { SaveCodec, SaveData } from './SaveCodec';
import type { SaveStore } from './SaveStore';

/**
 * 저장 칸 하나: 여정을 저장하고, 이어하기로 불러온다.
 * 글자로 바꾸는 일은 SaveCodec, 어디에 두는지는 SaveStore가 맡고, 이 클래스는 둘을 잇기만 한다.
 * 언제 저장할지(선택 뒤, 승리 뒤, 강화 뒤, 야영 뒤)는 이야기 쪽이 정한다. 전투 중에는 부르지 않는다.
 */
export class SaveSlot {
  constructor(
    private readonly codec: SaveCodec,
    private readonly store: SaveStore,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  /** 지금 여정을 저장한다. */
  save(campaign: Campaign): void {
    this.store.write(this.codec.encode(campaign.save(), this.clock()));
  }

  /** 믿을 수 있는 저장이 있으면 그 내용을, 없거나 깨졌으면 null. */
  peek(): SaveData | null {
    return this.codec.decode(this.store.read());
  }

  get hasSave(): boolean {
    return this.peek() !== null;
  }

  /** 저장한 여정을 불러와 campaign에 덮는다. 저장이 없거나 깨졌으면 아무것도 바꾸지 않고 false. */
  restore(campaign: Campaign): boolean {
    const data = this.peek();
    if (!data) return false;
    campaign.load(data.campaign);
    return true;
  }

  /** 새 여정을 시작할 때 지운다. */
  clear(): void {
    this.store.clear();
  }
}
