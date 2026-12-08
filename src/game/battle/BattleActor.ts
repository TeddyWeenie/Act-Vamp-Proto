import type { Combatant } from '../../battle/Combatant';
import type { CommandId } from '../../battle/commands';
import type { ClearanceMap } from '../capabilities';
import { FollowRoute } from '../control/FollowRoute';
import type { ScriptedController } from '../control/ScriptedController';
import type { Character } from '../entities/Character';
import { LUNGE_PACE } from '../states/characterStates';
import { planRoute } from '../logic/route';
import type { Vec2, Vec3 } from '../logic/view';
import type { Hold } from './beats';
import type { StrikeStyle } from './StrikeStyle';

/** 전투에 나서는 한 사람의 몸, 그 몸을 움직이는 조종자, 공격하는 방식. */
export interface Performer {
  readonly body: Character<string>;
  readonly lead: ScriptedController;
  /** 보통 공격하는 방식. */
  readonly style: StrikeStyle;
  /** 명령마다 따로 보여 주는 고유 기술(리시엔의 혈월 찌르기). 없는 명령은 보통 방식으로 보여 준다. */
  readonly skills?: Partial<Readonly<Record<CommandId, StrikeStyle>>>;
}

/** 자리에서 이보다 멀리 서 있으면 자리로 바로 옮긴다. */
const SLOT_TOLERANCE = 0.2;
/**
 * 적에게 달려들 때와 제자리로 돌아올 때 걷는 속도에 곱하는 배율.
 * 대쉬 그림이 있는 인물은 달리지 않고 웅크렸다 박차 한 번에 날아드므로 LUNGE_PACE로 붙는다.
 */
const DASH_PACE = 3.2;
const RETURN_PACE = 2.4;
/** 달려가서 대상과 몸 사이에 남기는 틈. 무기가 닿을 만큼이다. */
const REACH_GAP = 0.35;
/**
 * 대상 앞에 설 자리를 고를 때 화면 앞쪽(+z)으로 비켜 보는 거리들. 같은 줄에 서면 그림이 겹쳐 누가 앞인지 흔들리므로
 * 조금 앞에 서서 때리는 쪽이 늘 앞에 보이게 하고, 그 자리가 막혀 있으면 차례로 다른 자리를 본다.
 */
const APPROACH_SHIFTS = [0.3, 0.7, -0.3, 1.1, -0.7];
/** 길을 고를 때 발밑 원에 더하는 여유. 나무 둥치나 벽에 스치지 않게 한다. */
const PATH_SPARE = 0.08;
/** 탄이 나가는 자리: 몸 앞으로 이만큼, 키의 이 비율 높이(지팡이 끝). */
const MUZZLE_AHEAD = 0.9;
const MUZZLE_RISE = 0.62;
/** 맞는 자리: 키의 이 비율 높이(가슴). */
const CHEST_RISE = 0.5;

/**
 * 전투 수치(Combatant)와 장면 속의 몸(Character)을 이어 준다.
 * 자리로 걸어가기, 맞은편 바라보기, 공격 동작을 시키고, 수치가 바뀌면 몸의 모습을 맞춘다.
 * 쓰러졌을 때 어떻게 보일지는 아군과 적이 달라서 하위 클래스가 정한다.
 */
export abstract class BattleActor {
  private route: FollowRoute | null = null;
  private slot: Vec2 | null = null;
  /** 대형 자리에서 바라보는 쪽(맞은편). 달려들 자리와 돌아와서 볼 쪽을 정한다. */
  private heading: Vec2 = { x: 1, z: 0 };

  constructor(
    readonly combatant: Combatant,
    protected readonly body: Character<string>,
    private readonly lead: ScriptedController,
    readonly style: StrikeStyle,
    private readonly ground: ClearanceMap,
    private readonly skills: Partial<Readonly<Record<CommandId, StrikeStyle>>> = {},
  ) {}

  /** 그 명령을 보여 줄 방식. 고유 기술이 없거나 명령 없이 때리면(적의 공격) 보통 방식이다. */
  styleFor(command: CommandId | null): StrikeStyle {
    return (command && this.skills[command]) ?? this.style;
  }

  /** 키. 대형이 나무나 건물에 가리는지 볼 때 가장 큰 사람의 키로 본다. */
  get height(): number {
    return this.body.height;
  }

  get position(): Readonly<Vec2> {
    return this.body.position;
  }

  /** 발밑. 머리 위와 함께 몸이 화면에서 차지하는 자리를 알려 준다. */
  get feet(): Vec3 {
    const { x, z } = this.body.position;
    return { x, y: this.body.elevation, z };
  }

  /** 머리 위. 숫자와 표시를 띄울 자리다. */
  get overhead(): Vec3 {
    const { x, z } = this.body.position;
    return { x, y: this.body.elevation + this.body.height * 1.05, z };
  }

  /** 몸 폭의 절반. 달려가서 설 자리를 정할 때 쓴다. */
  get halfWidth(): number {
    return this.body.halfWidth;
  }

  /** 맞는 자리(가슴 높이). 타격 이펙트가 여기서 튀고 탄이 여기로 날아온다. */
  get chest(): Vec3 {
    const { x, z } = this.body.position;
    return { x, y: this.body.elevation + this.body.height * CHEST_RISE, z };
  }

  /** 탄이 나가는 자리(몸 앞, 지팡이 끝 높이). */
  get muzzle(): Vec3 {
    const { x, z } = this.body.position;
    return {
      x: x + this.heading.x * MUZZLE_AHEAD,
      y: this.body.elevation + this.body.height * MUZZLE_RISE,
      z: z + this.heading.z * MUZZLE_AHEAD,
    };
  }

  /** 대형의 자기 자리로 걸어간다. */
  moveTo(slot: Readonly<Vec2>): void {
    this.body.setArmed(true);
    this.slot = { x: slot.x, z: slot.z };
    this.walk(this.slot, 1);
  }

  /**
   * 대상의 앞, 무기가 닿는 자리까지 달려간다. 닿거나 막히면 끝나는 기다림을 돌려준다.
   * 대쉬 그림이 있으면 웅크렸다 박차 한 번에 날아들고, 박차는 순간 그 발밑과 가는 쪽을 onLaunch에 알린다.
   */
  charge(target: BattleActor, onLaunch?: (feet: Vec3, toward: Vec2) => void): Hold {
    const lunges = this.body.lunges;
    if (lunges && onLaunch)
      this.body.onNextLaunch((from, dir) => onLaunch({ x: from.x, y: this.body.elevation, z: from.z }, dir));
    this.walk(this.approachTo(target), lunges ? LUNGE_PACE : DASH_PACE);
    return this.untilSettled();
  }

  /** 대상의 이쪽 편, 무기가 닿는 거리에서 발 디딜 수 있는 자리. 다 막혀 있으면 바로 앞자리를 고른다. */
  private approachTo(target: BattleActor): Vec2 {
    const gap = this.halfWidth + target.halfWidth + REACH_GAP;
    const { x, z } = target.position;
    const front = { x: x - this.heading.x * gap, z: z - this.heading.z * gap };
    const radius = this.halfWidth + PATH_SPARE;
    // 막혔으면 바라보는 방향의 옆으로 비켜 선다.
    const aside = { x: -this.heading.z, z: this.heading.x };
    for (const shift of APPROACH_SHIFTS) {
      const spot = { x: front.x + aside.x * shift, z: front.z + aside.z * shift };
      if (this.ground.isClear(spot, radius)) return spot;
    }
    return front;
  }

  /** 대형의 자기 자리로 뛰어 돌아간다. */
  retreat(): Hold {
    if (this.slot) this.walk(this.slot, RETURN_PACE);
    return this.untilSettled();
  }

  /** 대상을 바라본다. */
  face(target: BattleActor): void {
    const { x, z } = this.body.position;
    this.body.turnTo({ x: target.position.x - x, z: target.position.z - z });
  }

  /** 돌아온 자리에서 다시 맞은편을 본다. */
  standBack(): void {
    this.takePlace(this.heading);
  }

  /** 맞아서 away 쪽으로 밀리고 번쩍인다. */
  flinch(away: Readonly<Vec2>, push: number, flash: number): void {
    this.body.recoil(away, push);
    this.body.flash(flash);
    this.body.wince();
  }

  /** 자리에 닿았거나, 길이 막혀 더 못 가고 멈췄는지. */
  get settled(): boolean {
    return this.route?.arrived ?? true;
  }

  /** 자리를 잡고 맞은편을 본다. 길이 막혀 못 닿았으면 그 자리로 바로 옮긴다(자리는 미리 빈 곳으로 골라 두었다). */
  takePlace(facing: Readonly<Vec2>): void {
    const length = Math.hypot(facing.x, facing.z);
    if (length > 0) this.heading = { x: facing.x / length, z: facing.z / length };
    if (this.slot) {
      const { x, z } = this.body.position;
      if (Math.hypot(this.slot.x - x, this.slot.z - z) > SLOT_TOLERANCE) this.body.placeAt(this.slot);
    }
    this.lead.travel(null);
    this.route = null;
    this.body.turnTo(facing);
  }

  /** 공격 동작을 한 번 한다. */
  strike(): void {
    this.lead.attack();
  }

  /** 지금 걷는 길이 끝나면 끝나는 기다림. 달려가기와 돌아오기를 기다릴 때 쓴다. */
  private untilSettled(): Hold {
    const actor = this;
    return {
      get done(): boolean {
        return actor.settled;
      },
    };
  }

  private walk(point: Readonly<Vec2>, pace: number): void {
    const path = planRoute(this.body.position, point, this.halfWidth + PATH_SPARE, (p, r) =>
      this.ground.isClear(p, r),
    );
    this.route = new FollowRoute(path, pace);
    this.lead.travel(this.route);
  }

  /** 전투가 끝나 자리를 떠나도 되게 한다. */
  dismiss(): void {
    this.body.setArmed(false);
    this.lead.travel(null);
    this.route = null;
    this.slot = null;
  }

  /** 수치에 맞춰 몸의 모습을 고친다(쓰러짐, 다시 일어남). */
  abstract refresh(): void;
}

/** 아군: 쓰러지면 그 자리에 눕고, 회복되면 다시 일어난다. */
export class AllyActor extends BattleActor {
  refresh(): void {
    this.body.setFallen(!this.combatant.alive);
  }
}

/** 쓰러진 적이 구겨지며 사라지는 시간(초). 찢어져 흩어지는 이펙트와 길이를 맞췄다. */
const VANISH_SECONDS = 0.6;

/** 적: 쓰러지면 구겨지며 옅어지다 장면에서 사라진다(찢어진 종이는 이펙트가 그린다). */
export class FoeActor extends BattleActor {
  /** 쓰러진 몸을 사라지게 한다. 이펙트와 같은 순간에 부른다. */
  fallAway(): void {
    if (this.body.hidden || this.body.vanishing) return;
    this.body.vanish(VANISH_SECONDS);
  }

  refresh(): void {
    if (this.combatant.alive) {
      if (this.body.hidden || this.body.vanishing) this.body.restore();
      return;
    }
    // 사라지는 중이면 끝까지 보여 주고, 연출 없이 쓰러졌으면(전투를 끝낼 때) 바로 감춘다.
    if (!this.body.vanishing) this.body.setVisible(false);
  }
}
