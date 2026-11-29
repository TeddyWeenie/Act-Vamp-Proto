/**
 * 되돌릴 수 없는 일(저장 지우기)을 맡은 단추. 처음 누르면 한 번 더 누르라고 바뀌고, 두 번째에야 일을 한다.
 * 다른 곳을 누르거나 화면을 다시 열면 처음 상태로 돌아간다(reset).
 */
export class TwoStepButton {
  private armed = false;

  constructor(
    readonly element: HTMLButtonElement,
    private readonly label: string,
    private readonly warning: string,
    action: () => void,
  ) {
    element.type = 'button';
    element.addEventListener('click', () => {
      if (!this.armed) {
        this.armed = true;
        element.textContent = this.warning;
        element.classList.add('armed');
        return;
      }
      this.reset();
      action();
    });
    this.reset();
  }

  reset(): void {
    this.armed = false;
    this.element.textContent = this.label;
    this.element.classList.remove('armed');
  }
}
