import { Color, Group, Sprite, SpriteMaterial, type Texture } from 'three';
import type { BattleEffects, BurstKind, Flight, MendEffect } from '../game/capabilities';
import { Entity } from '../game/entities/Entity';
import { groundToScreen, type Vec2, type Vec3 } from '../game/logic/view';
import type { FxSheetName } from '../data/effects';
import type { FxSheet, FxSheets } from './fx/FxSheets';
import { ORDER } from './look';

/** 종이 조각이 떨어지는 힘(월드 단위/초²). 종이라서 실제 중력보다 약하게 둔다. */
const GRAVITY = 14;
/** 룬 탄이 나는 빠르기(월드 단위/초)와, 가까워도 이만큼은 날아가는 시간(초), 날아가며 솟는 높이. */
const BOLT_SPEED = 13;
const BOLT_MIN_SECONDS = 0.2;
const BOLT_ARC = 0.45;
/** 룬 탄이 꼬리 조각을 떨구는 간격(초)과 그림 칸을 넘기는 빠르기(초당 칸). */
const TRAIL_EVERY = 0.03;
const BOLT_FPS = 24;
/** 룬 탄 그림의 크기(월드 단위). 그림 칸에는 여백이 있어서 실제 원반은 이보다 작다. */
const BOLT_SIZE = 1.25;

/** 종이 조각 그림의 칸: 0 세모, 1 가는 조각, 2 찢긴 네모, 3 꽃잎, 4 별, 5 마름모. */
const SCRAP_PETAL = 3;

/** 대쉬 바람 그림의 크기(월드 단위), 그림 속 바람이 원래 올라가는 각도, 화면 방향에 맞춰 더 기울이는 한도(라디안). */
const GUST_SIZE = 2.4;
const GUST_RISE = 0.3;
const GUST_TILT = 0.7;

/** 효과 하나. 시간이 흐르면 스스로 움직이고, 끝나면 false를 돌려 치워지게 한다. */
abstract class Spark {
  readonly sprite: Sprite;
  protected age = 0;

  protected constructor(texture: Texture, tint: string, size: number) {
    this.sprite = new Sprite(
      new SpriteMaterial({
        map: texture,
        color: new Color(tint),
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.sprite.renderOrder = ORDER.effect;
    this.sprite.scale.setScalar(size);
  }

  /** 한 걸음 진행한다. 아직 남아 있으면 true. */
  step(dt: number): boolean {
    this.age += dt;
    return this.advance(dt);
  }

  dispose(): void {
    this.sprite.material.dispose();
  }

  protected abstract advance(dt: number): boolean;

  protected place(at: Readonly<Vec3>): void {
    this.sprite.position.set(at.x, at.y, at.z);
  }
}

/** 그림 한 장(6칸)을 한 번 재생하는 효과. 끝 무렵에 옅어진다. */
interface FlipbookPlay {
  /** 재생 시간(초). */
  readonly life: number;
  /** 화면 평면에서 돌린 각도(라디안). */
  readonly turn?: number;
  /** 좌우를 뒤집을지(왼쪽으로 휘두른 베기). */
  readonly mirror?: boolean;
  /** 재생하는 동안 크기가 이 배율로 바뀐다. */
  readonly grow?: number;
}

class Flipbook extends Spark {
  constructor(
    private readonly sheet: FxSheet,
    private readonly size: number,
    at: Readonly<Vec3>,
    private readonly play: FlipbookPlay,
  ) {
    super(sheet.at(0), '#ffffff', size);
    this.sprite.material.rotation = play.turn ?? 0;
    this.place(at);
    this.advance();
  }

  protected advance(): boolean {
    const k = Math.min(1, this.age / this.play.life);
    const material = this.sprite.material;
    material.map = this.sheet.at(k);
    material.opacity = k < 0.75 ? 1 : (1 - k) / 0.25;
    const scale = this.size * (1 + ((this.play.grow ?? 1) - 1) * k);
    this.sprite.scale.set(this.play.mirror ? -scale : scale, scale, 1);
    return k < 1;
  }
}

/** 튀어 올랐다가 돌며 떨어지는 종이 조각(그림의 흰 종이에 색을 입혀 쓴다). 끝 무렵에 옅어진다. */
class Shard extends Spark {
  private readonly at: Vec3;
  private readonly velocity: Vec3;

  constructor(
    texture: Texture,
    tint: string,
    size: number,
    from: Readonly<Vec3>,
    velocity: Readonly<Vec3>,
    private readonly life: number,
    private readonly spin: number,
    private readonly fall = GRAVITY,
  ) {
    super(texture, tint, size);
    this.at = { ...from };
    this.velocity = { ...velocity };
    this.sprite.material.rotation = Math.random() * Math.PI * 2;
    this.place(this.at);
  }

  protected advance(dt: number): boolean {
    this.velocity.y -= this.fall * dt;
    this.at.x += this.velocity.x * dt;
    this.at.y += this.velocity.y * dt;
    this.at.z += this.velocity.z * dt;
    this.place(this.at);
    this.sprite.material.rotation += this.spin * dt;
    const k = this.age / this.life;
    this.sprite.material.opacity = k < 0.6 ? 1 : Math.max(0, (1 - k) / 0.4);
    return k < 1;
  }
}

/** 지팡이 끝에서 대상까지 돌며 날아가는 룬 탄. 꼬리로 작은 조각을 떨구고, 닿으면 터진다. */
class RuneBolt extends Spark implements Flight {
  private readonly duration: number;
  private trailClock = 0;
  private arrived = false;

  constructor(
    private readonly sheet: FxSheet,
    private readonly from: Readonly<Vec3>,
    private readonly to: Readonly<Vec3>,
    private readonly trail: (at: Vec3) => void,
    private readonly land: (at: Vec3, away: Vec2) => void,
    azimuth = 0,
  ) {
    super(sheet.loop(0), '#ffffff', BOLT_SIZE);
    const distance = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    this.duration = Math.max(BOLT_MIN_SECONDS, distance / BOLT_SPEED);
    // 그림의 꼬리는 왼쪽으로 끌린다. 화면에서 나는 쪽(오른쪽이 0)으로 돌린다. 화면 아래(카메라 쪽)는 내려가는 쪽이다.
    const flat = groundToScreen({ x: to.x - from.x, z: to.z - from.z }, azimuth);
    this.sprite.material.rotation = Math.atan2(to.y - from.y + flat.up * 0.6, flat.right);
    this.place(from);
  }

  get landed(): boolean {
    return this.arrived;
  }

  protected advance(dt: number): boolean {
    const k = Math.min(1, this.age / this.duration);
    const at = {
      x: this.from.x + (this.to.x - this.from.x) * k,
      y: this.from.y + (this.to.y - this.from.y) * k + Math.sin(Math.PI * k) * BOLT_ARC,
      z: this.from.z + (this.to.z - this.from.z) * k,
    };
    this.place(at);
    this.sprite.material.map = this.sheet.loop(Math.floor(this.age * BOLT_FPS));
    this.trailClock += dt;
    while (this.trailClock >= TRAIL_EVERY) {
      this.trailClock -= TRAIL_EVERY;
      this.trail(at);
    }
    if (k < 1) return true;
    this.arrived = true;
    this.land(at, { x: this.to.x - this.from.x, z: this.to.z - this.from.z });
    return false;
  }
}

/** 빨려 드는 기운 한 점이 떠나기 전 기다리는 시간의 폭(초), 날아가는 시간(초), 옆으로 휘는 정도. */
const DRAIN_SPREAD = 0.22;
const DRAIN_SECONDS = 0.45;
const DRAIN_BEND = 0.9;
const DRAIN_MOTES = 8;

/** 맞은 자리에서 리시엔에게 휘어 날아가는 붉은 꽃잎 한 장. 늦게 떠나는 것일수록 다른 쪽으로 휜다. */
class Mote extends Spark {
  private arrived = false;
  private readonly bend: Vec3;

  constructor(
    texture: Texture,
    tint: string,
    size: number,
    private readonly from: Readonly<Vec3>,
    private readonly to: Readonly<Vec3>,
    private readonly delay: number,
    side: number,
  ) {
    super(texture, tint, size);
    this.bend = { x: 0, y: 0.6 + Math.random() * 0.6, z: side * DRAIN_BEND };
    this.sprite.visible = false;
    this.sprite.material.rotation = Math.random() * Math.PI * 2;
    this.place(from);
  }

  get landed(): boolean {
    return this.arrived;
  }

  protected advance(dt: number): boolean {
    const k = Math.min(1, Math.max(0, (this.age - this.delay) / DRAIN_SECONDS));
    this.sprite.visible = this.age >= this.delay;
    const ease = k * k * (3 - 2 * k);
    const lift = Math.sin(Math.PI * ease);
    this.place({
      x: this.from.x + (this.to.x - this.from.x) * ease + this.bend.x * lift,
      y: this.from.y + (this.to.y - this.from.y) * ease + this.bend.y * lift,
      z: this.from.z + (this.to.z - this.from.z) * ease + this.bend.z * lift,
    });
    this.sprite.material.rotation += 6 * dt;
    if (k < 1) return true;
    this.arrived = true;
    return false;
  }
}

/** 맞은 것의 종류마다 띄울 그림, 그 크기와 길이, 함께 흩날릴 종이 조각의 색과 수. */
interface BurstStyle {
  readonly sheet: FxSheetName;
  readonly size: number;
  readonly life: number;
  readonly scraps: readonly string[];
  readonly count: number;
  readonly speed: number;
}

const BURSTS: Readonly<Record<BurstKind, BurstStyle>> = {
  flesh: {
    sheet: 'hitFlesh',
    size: 2.1,
    life: 0.36,
    scraps: ['#fff4e0', '#f3dcc0', '#e0574b', '#9b2f2f'],
    count: 5,
    speed: 4.2,
  },
  barrier: {
    sheet: 'hitBarrier',
    size: 2.0,
    life: 0.36,
    scraps: ['#ffffff', '#cdeeff', '#8fd0f5'],
    count: 4,
    speed: 3.6,
  },
  shatter: {
    sheet: 'shatter',
    size: 3.0,
    life: 0.5,
    scraps: ['#ffffff', '#cdeeff', '#8fd0f5', '#5aa9e0', '#2f6fa8'],
    count: 9,
    speed: 5.6,
  },
  guard: { sheet: 'guard', size: 1.7, life: 0.4, scraps: ['#e9e4da', '#b9b2a6'], count: 2, speed: 2.6 },
  rune: {
    sheet: 'runeHit',
    size: 2.2,
    life: 0.4,
    scraps: ['#e9fffb', '#8ff0e2', '#3fc6b6'],
    count: 5,
    speed: 3.8,
  },
};

/** 회복의 종류마다 띄울 그림. 흡혈은 drain이 따로 보여 주므로 없다. */
const MENDS: Readonly<Record<MendEffect, { sheet: FxSheetName; size: number; life: number; lift: number }>> =
  {
    hp: { sheet: 'heal', size: 2.2, life: 0.75, lift: 0.1 },
    barrier: { sheet: 'barrierUp', size: 2.4, life: 0.7, lift: -0.2 },
    guard: { sheet: 'guard', size: 1.7, life: 0.5, lift: 0.2 },
  };

/**
 * 전투의 시각 효과를 장면에 띄운다. 모양은 모두 Higgsfield로 그린 종이 오리기 그림(data/effects.ts)이고,
 * 코드는 언제·어디에·얼마나 크게 띄울지와 조각이 날아가는 움직임만 맡는다.
 * 월드의 시간으로 움직이므로 히트 스톱이 걸리면 효과도 함께 멈춰, 맞은 순간의 그림이 또렷하게 남는다.
 */
export class PaperEffects extends Entity implements BattleEffects {
  private sparks: Spark[] = [];

  /** azimuth: 카메라를 수직축으로 돌린 각(라디안). 화면에서 왼쪽·오른쪽이 어디인지 알 때 쓴다. */
  constructor(
    private readonly sheets: FxSheets,
    private readonly azimuth = 0,
  ) {
    super(new Group());
  }

  burst(at: Readonly<Vec3>, kind: BurstKind, away: Readonly<Vec2>): void {
    const style = BURSTS[kind];
    this.flip(style.sheet, style.size, at, { life: style.life, turn: (Math.random() - 0.5) * 0.5 });
    const length = Math.hypot(away.x, away.z);
    const dir = length > 0 ? { x: away.x / length, z: away.z / length } : { x: 0, z: 0 };
    for (let i = 0; i < style.count; i++) {
      // 조각은 대부분 맞은 방향으로, 일부는 사방으로 튄다.
      const angle = Math.random() * Math.PI * 2;
      const scatter = 0.45 + Math.random() * 0.8;
      const speed = style.speed * (0.5 + Math.random() * 0.7);
      const velocity = {
        x: (dir.x * 0.8 + Math.cos(angle) * scatter) * speed,
        y: 2 + Math.random() * 3.2,
        z: (dir.z * 0.8 + Math.sin(angle) * scatter) * speed * 0.6,
      };
      this.scrap(style.scraps[i % style.scraps.length]!, 0.22 + Math.random() * 0.16, at, velocity, 0.5);
    }
  }

  slash(at: Readonly<Vec3>, away: Readonly<Vec2>): void {
    // 그림은 왼쪽 위에서 오른쪽 아래로 벤다. 왼쪽으로 휘두르면 좌우를 뒤집는다.
    const leftward = groundToScreen({ x: away.x, z: away.z }, this.azimuth).right < 0;
    this.flip('slash', 2.3, at, { life: 0.26, mirror: leftward, turn: (Math.random() - 0.5) * 0.4 });
  }

  gust(at: Readonly<Vec3>, toward: Readonly<Vec2>): void {
    // 그림은 왼쪽 아래 흙먼지에서 오른쪽(조금 위)으로 바람이 분다. 화면에서 가는 쪽에 맞춰 뒤집고 기울이며,
    // 흙먼지가 박찬 발밑에 오도록 그림 가운데를 가는 쪽으로 조금 앞에 둔다.
    const length = Math.hypot(toward.x, toward.z);
    if (length === 0) return;
    const dir = { x: toward.x / length, z: toward.z / length };
    const screen = groundToScreen(dir, this.azimuth);
    const leftward = screen.right < 0;
    const tilt = Math.max(
      -GUST_TILT,
      Math.min(GUST_TILT, Math.atan2(screen.up, Math.abs(screen.right)) - GUST_RISE),
    );
    const center = {
      x: at.x + dir.x * GUST_SIZE * 0.3,
      y: at.y + GUST_SIZE * 0.3,
      z: at.z + dir.z * GUST_SIZE * 0.3,
    };
    this.flip('dashWind', GUST_SIZE, center, { life: 0.42, mirror: leftward, turn: leftward ? -tilt : tilt });
  }

  launch(from: Readonly<Vec3>, to: Readonly<Vec3>): Flight {
    // 지팡이 끝에서 술식 고리가 열리며 탄이 나간다.
    this.flip('runeCast', 1.5, from, { life: 0.34 });
    const bolt = new RuneBolt(
      this.sheets.get('runeBolt'),
      from,
      to,
      (at) => this.trail(at),
      (at, away) => this.burst(at, 'rune', away),
      this.azimuth,
    );
    this.add(bolt);
    return bolt;
  }

  bloodMoon(at: Readonly<Vec3>): void {
    // 초승달은 대상 뒤 조금 위에 크게 떠오르고, 엇갈린 찌르기 자국이 함께 남는다.
    this.flip('bloodMoon', 3.1, { x: at.x, y: at.y + 0.45, z: at.z - 0.3 }, { life: 0.62 });
  }

  drain(from: Readonly<Vec3>, to: Readonly<Vec3>): Flight {
    const petal = this.sheets.get('scraps').frames[SCRAP_PETAL]!;
    const motes: Mote[] = [];
    for (let i = 0; i < DRAIN_MOTES; i++) {
      const color = i % 3 === 0 ? '#ffc4cf' : i % 3 === 1 ? '#e23a4e' : '#a3122e';
      const side = (i % 2 === 0 ? 1 : -1) * (0.3 + Math.random() * 0.7);
      const mote = new Mote(
        petal,
        color,
        0.3 + Math.random() * 0.14,
        from,
        to,
        (i / DRAIN_MOTES) * DRAIN_SPREAD,
        side,
      );
      motes.push(mote);
      this.add(mote);
    }
    let shown = false;
    const effects = this;
    return {
      get landed(): boolean {
        const done = motes.every((mote) => mote.landed);
        if (done && !shown) {
          shown = true;
          effects.flip('drain', 2.0, to, { life: 0.5 });
        }
        return done;
      },
    };
  }

  toll(at: Readonly<Vec3>): void {
    const ground = { x: at.x, y: at.y + 0.3, z: at.z };
    this.flip('toll', 4.4, ground, { life: 0.6 });
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.3;
      const speed = 3 + Math.random() * 3;
      const velocity = {
        x: Math.cos(angle) * speed,
        y: 3 + Math.random() * 3,
        z: Math.sin(angle) * speed * 0.6,
      };
      this.scrap(i % 2 === 0 ? '#ff8a2a' : '#9a9089', 0.24 + Math.random() * 0.14, ground, velocity, 0.6);
    }
  }

  vanish(at: Readonly<Vec3>, size: number): void {
    // 몸 가운데에서 종이가 찢어지며 구름처럼 피어오르고, 찢긴 조각이 사방으로 날린다.
    this.flip('vanish', size * 1.35, at, { life: 0.75 });
    const colours = ['#d9d2c3', '#8f8a86', '#7d5a8c', '#a63a3a', '#e8c46a'];
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 2 + Math.random() * 2.6;
      const velocity = {
        x: Math.cos(angle) * speed,
        y: 2.5 + Math.random() * 3.5,
        z: Math.sin(angle) * speed * 0.6,
      };
      this.scrap(colours[i % colours.length]!, 0.2 + Math.random() * 0.18, at, velocity, 0.7);
    }
  }

  mend(at: Readonly<Vec3>, kind: MendEffect): void {
    const style = MENDS[kind];
    this.flip(
      style.sheet,
      style.size,
      { x: at.x, y: at.y + style.lift, z: at.z + 0.05 },
      { life: style.life },
    );
  }

  override update(dt: number): void {
    // 걸음 도중에 새 효과가 생길 수 있으므로(룬 탄이 닿아 터짐) 지금 목록을 떼어 놓고, 새 목록에 남는 것과 새로 생긴 것을 모은다.
    const current = this.sparks;
    this.sparks = [];
    for (const spark of current) {
      if (spark.step(dt)) this.sparks.push(spark);
      else {
        this.root.remove(spark.sprite);
        spark.dispose();
      }
    }
  }

  private flip(name: FxSheetName, size: number, at: Readonly<Vec3>, play: FlipbookPlay): void {
    this.add(new Flipbook(this.sheets.get(name), size, at, play));
  }

  /** 흰 종이 조각 그림 하나에 색을 입혀 날린다. */
  private scrap(
    color: string,
    size: number,
    at: Readonly<Vec3>,
    velocity: Readonly<Vec3>,
    life: number,
  ): void {
    const texture = this.sheets.get('scraps').loop(Math.floor(Math.random() * 6));
    const spin = (Math.random() - 0.5) * 16;
    this.add(new Shard(texture, color, size, at, velocity, life + Math.random() * 0.3, spin));
  }

  /** 룬 탄의 꼬리: 거의 떨어지지 않고 떠 있다가 사라지는 작은 청록 조각. */
  private trail(at: Readonly<Vec3>): void {
    const drift = {
      x: (Math.random() - 0.5) * 0.8,
      y: 0.3 + Math.random() * 0.5,
      z: (Math.random() - 0.5) * 0.4,
    };
    const colors = BURSTS.rune.scraps;
    const texture = this.sheets.get('scraps').loop(Math.floor(Math.random() * 6));
    const color = colors[Math.floor(Math.random() * colors.length)]!;
    this.add(new Shard(texture, color, 0.16 + Math.random() * 0.1, at, drift, 0.38, 10, 0));
  }

  private add(spark: Spark): void {
    this.sparks.push(spark);
    this.root.add(spark.sprite);
  }
}
