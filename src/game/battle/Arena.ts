import type { BattleGround } from '../entities/BattleGround';
import type { FormationPlan } from '../logic/formation';
import { screenRight, screenUp, type Vec2 } from '../logic/view';
import type { CameraFocus } from '../systems/CameraFocus';

/** 전투가 벌어지는 자리를 꾸미는 것. 전투 장면은 싸움터가 어떻게 연출되는지 모른다. */
export interface Arena {
  open(plan: FormationPlan): void;
  close(): void;
}

/** 화면을 당겨 보는 것. */
export interface CloseUpLens {
  closeUp(ratio: number): void;
}

/** 싸움터를 화면에 어떻게 담을지 정하는 데 필요한 카메라 사정. */
export interface ArenaView {
  /** 카메라가 지면에서 올라간 각도(라디안). */
  readonly elevation: number;
  /** 보통 때 화면 세로에 들어오는 월드 길이. */
  readonly viewHeight: number;
  /** 카메라를 수직축으로 돌린 각(라디안). 없으면 0(화면 가로세로가 지면의 X·Z축과 나란함). */
  readonly azimuth?: number;
}

/** 대형 둘레에 두는 여유. 캐릭터의 몸 너비와 발밑 타원의 번짐만큼이다. */
const MARGIN_X = 3.6;
const MARGIN_Z = 3.4;
/** 위아래 띠 사이, 대형이 보여야 하는 구역이 화면 세로에서 차지하는 비율과 그 가운데의 위치(위에서부터). */
const BAND = 0.68;
const BAND_CENTRE = 0.52;
/** 가장 큰 캐릭터의 키. 대형의 맨 뒷줄 머리까지 화면에 담으려고 쓴다. */
const HEADROOM = 3;
/** 아군 발밑에서 아래로 펼쳐지는 명령창이 차지하는 깊이(지면 길이). 대각선 대형에서만 더한다. */
const MENU_DROP = 2.6;
/** 카메라가 바라보는 점의 높이(QuarterCamera가 지면 위 1을 본다). */
const LOOK_HEIGHT = 1;
/** 전투 중 화면을 당기거나 미는 배율의 한계. 1보다 작으면 당겨 본다. */
const CLOSEST = 0.74;
const FARTHEST = 1.2;

/**
 * 걷던 자리를 그대로 싸움터로 쓴다. 화면을 바꾸지 않고, 대형이 선 곳의 바닥을 가라앉히고 카메라를 그 자리에 모은다.
 * "따로 마련한 무대 같지만 싸우는 곳은 지금 있는 곳"이라는 느낌을 내는 역할이다.
 * 이름표와 명령 메뉴가 캐릭터 곁에 붙으므로 화면 아래를 비워 둘 필요가 없다. 대형을 화면 가운데에 크게 담도록 카메라의 거리와 위치를 대형 크기에 맞춘다.
 */
export class FieldArena implements Arena {
  constructor(
    private readonly focus: CameraFocus,
    private readonly lens: CloseUpLens,
    private readonly ground: BattleGround,
    private readonly view: ArenaView,
  ) {}

  open(plan: FormationPlan): void {
    // 대형의 크기는 화면 기준으로 잰다: across는 화면 가로(오른쪽이 +), depth는 화면 세로(카메라 쪽이 +).
    const right = screenRight(this.view.azimuth ?? 0);
    const up = screenUp(this.view.azimuth ?? 0);
    const across = (p: Readonly<Vec2>): number => p.x * right.x + p.z * right.z;
    const depth = (p: Readonly<Vec2>): number => -(p.x * up.x + p.z * up.z);
    const toGround = (a: number, d: number): Vec2 => ({
      x: right.x * a - up.x * d,
      z: right.z * a - up.z * d,
    });

    const slots = [...plan.party, ...plan.enemies];
    const zs = slots.map(depth);
    // 대각선으로 마주 서면 아군이 적보다 화면 아래에 설 수 있다. 그때는 아군 발밑 아래로 펼쳐지는 명령창까지 담는다.
    const facingUp = Math.abs(plan.partyFacing.x * up.x + plan.partyFacing.z * up.z);
    const allyNear = Math.max(...plan.party.map(depth)) + (facingUp > 0.1 ? MENU_DROP : 0);
    zs.push(allyNear);
    const near = Math.max(...zs);
    const far = Math.min(...zs);
    this.showGround(plan);

    // 화면에서 세로로 차지하는 길이: 지면의 깊이는 비스듬히 눌려 보이고, 서 있는 몸은 그만큼 덜 눌린다.
    const sin = Math.sin(this.view.elevation);
    const head = HEADROOM * Math.cos(this.view.elevation);
    const needed = (near - far) * sin + head;
    const ratio = Math.max(CLOSEST, Math.min(FARTHEST, needed / (BAND * this.view.viewHeight)));
    // 대형의 가운데(머리까지 친 높이의 가운데)가 보이는 구역의 가운데에 오도록 카메라가 볼 곳을 화면 아래쪽으로 옮긴다.
    const rise =
      (0.5 - BAND_CENTRE) * this.view.viewHeight * ratio -
      head / 2 +
      LOOK_HEIGHT * Math.cos(this.view.elevation);
    this.focus.hold(toGround(across(plan.centre), (near + far) / 2 + rise / sin));
    this.lens.closeUp(ratio);
  }

  /** 싸움터 타원을 대형의 방향(아군에서 적 쪽과 그 직각)에 맞춰 깐다. 대형을 틀면 타원도 함께 틀어진다. */
  private showGround(plan: FormationPlan): void {
    const length = Math.hypot(plan.partyFacing.x, plan.partyFacing.z) || 1;
    const along = { x: plan.partyFacing.x / length, z: plan.partyFacing.z / length };
    const side = { x: -along.z, z: along.x };
    const slots = [...plan.party, ...plan.enemies];
    const us = slots.map((p) => p.x * along.x + p.z * along.z);
    const vs = slots.map((p) => p.x * side.x + p.z * side.z);
    const u = (Math.max(...us) + Math.min(...us)) / 2;
    const v = (Math.max(...vs) + Math.min(...vs)) / 2;
    this.ground.appear(
      { x: along.x * u + side.x * v, z: along.z * u + side.z * v },
      Math.max(...us) - Math.min(...us) + MARGIN_X,
      Math.max(...vs) - Math.min(...vs) + MARGIN_Z,
      along,
    );
  }

  close(): void {
    this.ground.vanish();
    this.focus.release();
    this.lens.closeUp(1);
  }
}
