/** 무엇이 끝나기를 기다리는 것(달려가기, 탄이 날아가기). done이 참이 되면 다음 토막으로 넘어간다. */
export interface Hold {
  readonly done: boolean;
}

/** 연출 한 토막이 끝난 뒤 기다리는 방법: 정해진 초, 또는 무엇이 끝날 때까지. */
export type Pause = number | Hold;

/** 연출 한 토막. 실행하고 나서 다음 토막까지 어떻게 기다릴지 돌려준다. */
export type Beat = () => Pause;
