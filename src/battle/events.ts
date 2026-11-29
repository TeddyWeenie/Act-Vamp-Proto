/** 회복의 종류: 생명력, 배리어, 방어 자세, 흡혈. */
export type MendKind = 'hp' | 'barrier' | 'guard' | 'drain';

/** 전투에서 일어난 일. 화면은 이것을 받아 연출과 숫자를 보여 준다. */
export type BattleEvent =
  | { readonly type: 'ready'; readonly actor: string }
  | {
      readonly type: 'hit';
      readonly actor: string;
      readonly target: string;
      readonly hp: number;
      readonly bp: number;
      readonly broken: boolean;
    }
  | {
      readonly type: 'heal';
      readonly target: string;
      readonly text: string;
      /** 무엇이 찼는지. 화면은 이것으로 회복 효과의 모양을 고른다. */
      readonly mend: MendKind;
    }
  | { readonly type: 'victory' }
  | { readonly type: 'defeat' };
