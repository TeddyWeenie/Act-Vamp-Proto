import { BalanceStore, browserStorage, DRAFT_KEY } from '../BalanceStore';
import { BalanceApp } from './BalanceApp';
import './balance.css';

// 전투 밸런스 시뮬레이터(/balance). 게임과 같은 주소에서 열리므로 「게임에 적용」한 수치를 게임이 그대로 읽는다.
const storage = browserStorage();
new BalanceApp(
  document.querySelector<HTMLElement>('#app')!,
  new BalanceStore(storage),
  new BalanceStore(storage, DRAFT_KEY),
);
