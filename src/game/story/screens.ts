import type { Battle } from '../../battle/Battle';
import type { Combatant } from '../../battle/Combatant';
import type { Enemy } from '../../battle/Enemy';
import type { GearSlot, PartyMember } from '../../battle/PartyMember';
import type { Supplies } from '../../battle/Supplies';
import type { CommandId } from '../../battle/commands';
import type { Conversation } from '../../story/Conversation';
import type { ScreenPoint } from '../capabilities';

/**
 * 장면이 플레이어에게 보여 주고 입력을 받는 화면들의 약속.
 * 장면은 이 약속에만 기대므로, 화면을 HTML로 그리든 다른 방법으로 그리든 장면 코드는 그대로다.
 */

/** 대사와 선택지를 보여 주는 화면. 대화를 끝까지 넘기면 onClose를 부른다. */
export interface DialogueScreen {
  present(talk: Conversation, onClose: () => void): void;
}

export interface ResultContent {
  readonly title: string;
  readonly heading: string;
  readonly body: string;
  readonly note?: string;
  /** 닫는 단추에 적는 말. */
  readonly button: string;
}

/** 전투 결과처럼 한 번 읽고 넘기는 화면. */
export interface ResultScreen {
  present(content: ResultContent, onClose: () => void): void;
}

/** "E 말 걸기" 같은 짧은 안내. null이면 감춘다. */
export interface PromptScreen {
  show(text: string | null): void;
}

export interface QuestContent {
  readonly title: string;
  readonly text: string;
  readonly objective: string;
  /** 어디로 가면 되는지 같은 덧붙이는 안내. */
  readonly hint?: string;
}

/** 지금 할 일을 알려 주는 화면. */
export interface QuestScreen {
  show(quest: QuestContent): void;
}

/** 전투 화면이 플레이어의 입력을 전하는 곳. */
export interface BattleOrders {
  command(id: CommandId): void;
  aim(enemy: Enemy): void;
}

export type FloatKind = 'damage' | 'barrier' | 'heal' | 'note';

/** 전투원 한 명이 지금 화면의 어디에 서 있는지. 이름표와 명령 메뉴를 그 곁에 붙이는 데 쓴다. */
export interface Standing {
  readonly who: Combatant;
  /** 발밑과 머리 위의 화면 위치. */
  readonly feet: ScreenPoint;
  readonly head: ScreenPoint;
}

/** 전투의 수치, 명령 메뉴, 머리 위 숫자를 보여 주는 화면. */
export interface BattleScreen {
  open(battle: Battle, supplies: Supplies, orders: BattleOrders): void;
  /** 차례가 온 아군의 명령 메뉴를 연다. null이면 닫는다. */
  offer(member: PartyMember | null): void;
  say(text: string): void;
  /** 화면의 한 점에서 떠오르는 글자(피해량, 회복량). */
  float(text: string, kind: FloatKind, at: ScreenPoint): void;
  /** 전투원들이 선 자리를 알려 준다. 이름표, 명령 메뉴, 머리 위 표시가 캐릭터를 따라다닌다. */
  arrange(standings: readonly Standing[]): void;
  /** 수치를 다시 읽어 막대를 고친다. */
  refresh(): void;
  close(): void;
}

/** 화면 전체를 덮는 검은 막. 문을 지나 다른 곳으로 옮겨 갈 때 쓴다. */
export interface CurtainScreen {
  /** 0이면 걷힘, 1이면 다 덮음. */
  cover(amount: number): void;
}

/** 대장간 창구에서 본 장비 강화 한 번의 값. */
export interface ForgeQuote {
  readonly gold: number;
  readonly shards: number;
}

/** 대장간 화면이 할 수 있는 일. 값 계산과 저장은 창구 뒤(ForgeCounter)가 맡고, 화면은 고르고 보여 주기만 한다. */
export interface ForgeDesk {
  readonly party: readonly PartyMember[];
  readonly supplies: Supplies;
  readonly maxLevel: number;
  /** 한 단계 올리는 값. 이미 최대면 null. */
  price(member: PartyMember, slot: GearSlot): ForgeQuote | null;
  canUpgrade(member: PartyMember, slot: GearSlot): boolean;
  /** 강화한다. 실패하면 까닭을 돌려준다. */
  upgrade(member: PartyMember, slot: GearSlot): string | null;
  switchWeapon(member: PartyMember): void;
  /** 화로 곁에서 쉬어 모두 회복한다. */
  rest(): void;
}

/** 대장간에서 장비를 고르고 강화하는 화면. 닫으면 onClose를 부른다. */
export interface ForgeScreen {
  open(desk: ForgeDesk, onClose: () => void): void;
}

/** 장 하나를 마쳤을 때 보여 주는 결말. 고른 길에 따라 그림과 첫 문장이 다르다. */
export interface EndingContent {
  /** 맨 위 작은 글씨(예: 제1장 · 재의 종소리). */
  readonly chapter: string;
  readonly eyebrow: string;
  readonly heading: string;
  /** 결말 그림 주소. */
  readonly image: string;
  /** 그림 설명(화면 읽기 프로그램용). */
  readonly caption: string;
  readonly body: string;
  readonly reward: string;
  readonly next: string;
}

/** 결말 화면에서 고를 수 있는 것: 마을로 돌아가기, 수첩 보기, 처음부터 다시. */
export type EndingPick = 'explore' | 'journal' | 'restart';

export interface EndingScreen {
  present(content: EndingContent, onPick: (pick: EndingPick) => void): void;
}

/** 수첩 한 쪽의 글 묶음. */
export interface JournalEntry {
  readonly title: string;
  readonly sub?: string;
  readonly body: string;
}

/** 수첩의 한 쪽(탭). */
export interface JournalPage {
  readonly id: string;
  readonly label: string;
  readonly entries: readonly JournalEntry[];
}

/** 여행 수첩. 쪽을 넘겨 보다가 닫으면 onClose를 부른다. */
export interface JournalScreen {
  open(pages: readonly JournalPage[], onClose: () => void): void;
}

/** 이어하기 화면에 적는 저장 요약. */
export interface TitleContent {
  readonly heading: string;
  readonly summary: string;
  /** 저장한 때를 사람이 읽기 쉽게 쓴 것. */
  readonly savedAt: string;
}

export type TitlePick = 'continue' | 'new';

/** 저장한 여정을 이어 할지, 처음부터 할지 고르는 화면. */
export interface TitleScreen {
  present(content: TitleContent, onPick: (pick: TitlePick) => void): void;
}
