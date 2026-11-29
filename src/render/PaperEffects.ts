import { CanvasTexture, Color, Group, SRGBColorSpace, Sprite, SpriteMaterial, type Texture } from 'three';
import type { BattleEffects, BurstKind, Flight } from '../game/capabilities';
import { Entity } from '../game/entities/Entity';
import type { Vec2, Vec3 } from '../game/logic/view';
import { ORDER } from './look';

/** 종이 조각이 떨어지는 힘(월드 단위/초²). 종이라서 실제 중력보다 약하게 둔다. */
const GRAVITY = 14;
/** 룬 탄이 나는 빠르기(월드 단위/초)와, 가까워도 이만큼은 날아가는 시간(초), 날아가며 솟는 높이. */
const BOLT_SPEED = 13;
const BOLT_MIN_SECONDS = 0.2;
const BOLT_ARC = 0.45;
/** 룬 탄이 꼬리 조각을 떨구는 간격(초). */
const TRAIL_EVERY = 0.018;
/** 룬 탄의 크기(월드 단위). 숨 쉬듯 조금씩 커졌다 작아진다. */
const BOLT_SIZE = 0.85;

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

/** 튀어 올랐다가 돌며 떨어지는 종이 조각. 끝 무렵에 옅어진다. */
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

/** 맞은 자리에 확 펼쳐졌다가 줄며 사라지는 표시(오려 낸 별, 고리). */
class Flare extends Spark {
  constructor(
    texture: Texture,
    tint: string,
    private readonly size: number,
    at: Readonly<Vec3>,
    private readonly life: number,
    private readonly from: number,
    private readonly to: number,
  ) {
    super(texture, tint, size * from);
    this.sprite.material.rotation = Math.random() * Math.PI * 2;
    this.place(at);
  }

  protected advance(): boolean {
    const k = Math.min(1, this.age / this.life);
    const ease = 1 - (1 - k) ** 3;
    this.sprite.scale.setScalar(this.size * (this.from + (this.to - this.from) * ease));
    this.sprite.material.opacity = k < 0.35 ? 1 : (1 - k) / 0.65;
    return k < 1;
  }
}

/** 지팡이 끝에서 대상까지 돌며 날아가는 룬 탄. 꼬리로 작은 조각을 떨구고, 닿으면 터진다. */
class RuneBolt extends Spark implements Flight {
  private readonly duration: number;
  private trailClock = 0;
  private arrived = false;

  constructor(
    texture: Texture,
    private readonly from: Readonly<Vec3>,
    private readonly to: Readonly<Vec3>,
    private readonly trail: (at: Vec3) => void,
    private readonly land: (at: Vec3, away: Vec2) => void,
  ) {
    super(texture, '#ffffff', BOLT_SIZE);
    const distance = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    this.duration = Math.max(BOLT_MIN_SECONDS, distance / BOLT_SPEED);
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
    this.sprite.material.rotation -= 9 * dt;
    this.sprite.scale.setScalar(BOLT_SIZE * (1 + 0.1 * Math.sin(this.age * 32)));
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
const DRAIN_MOTES = 9;

/** 맞은 자리에서 리시엔에게 휘어 날아가는 붉은 기운 한 점. 늦게 떠나는 것일수록 다른 쪽으로 휜다. */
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

/** 튀는 것의 종류마다 조각 색, 조각 수, 조각 크기, 별의 색과 크기, 고리를 함께 띄울지. */
interface BurstStyle {
  readonly colors: readonly string[];
  readonly count: number;
  readonly size: number;
  readonly speed: number;
  readonly flare: string;
  readonly flareSize: number;
  readonly ring: string | null;
}

const BURSTS: Readonly<Record<BurstKind, BurstStyle>> = {
  flesh: {
    colors: ['#fffaf0', '#f3dcc0', '#e0574b', '#9b2f2f'],
    count: 11,
    size: 0.2,
    speed: 4.2,
    flare: '#fff4dc',
    flareSize: 1.35,
    ring: null,
  },
  barrier: {
    colors: ['#ffffff', '#cdeeff', '#8fd0f5', '#5aa9e0'],
    count: 9,
    size: 0.18,
    speed: 3.6,
    flare: '#cfeeff',
    flareSize: 1.15,
    ring: null,
  },
  shatter: {
    colors: ['#ffffff', '#cdeeff', '#8fd0f5', '#5aa9e0', '#2f6fa8'],
    count: 20,
    size: 0.26,
    speed: 5.6,
    flare: '#e4f6ff',
    flareSize: 1.8,
    ring: '#9fdcff',
  },
  guard: {
    colors: ['#e9e4da', '#b9b2a6', '#8a847a'],
    count: 4,
    size: 0.14,
    speed: 2.6,
    flare: '#dcd6cc',
    flareSize: 0.8,
    ring: null,
  },
  rune: {
    colors: ['#e9fffb', '#8ff0e2', '#3fc6b6', '#1f8a86'],
    count: 10,
    size: 0.18,
    speed: 3.8,
    flare: '#b9fff4',
    flareSize: 1.2,
    ring: '#6fe6d6',
  },
};

/** 효과 그림을 캔버스에 직접 오려 그린다. 그림 파일 없이 종이 오리기 화풍에 맞춘 단순한 모양이다. */
class PaperCuts {
  readonly shard = this.draw(64, (g, s) => {
    g.beginPath();
    g.moveTo(s * 0.5, s * 0.06);
    g.lineTo(s * 0.94, s * 0.78);
    g.lineTo(s * 0.18, s * 0.9);
    g.closePath();
    g.fillStyle = '#ffffff';
    g.fill();
    g.lineWidth = s * 0.07;
    g.strokeStyle = 'rgba(40, 28, 30, 0.55)';
    g.stroke();
  });

  /** 들쭉날쭉한 별. 흰 바탕에 짙은 테두리를 둘러 종이를 오려 붙인 것처럼 보인다. */
  readonly star = this.draw(256, (g, s) => {
    const c = s / 2;
    const points = 9;
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = (i % 2 === 0 ? 0.47 : 0.2 + 0.06 * Math.sin(i * 2.3)) * s;
      const a = (i / (points * 2)) * Math.PI * 2;
      g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    g.closePath();
    g.fillStyle = '#ffffff';
    g.fill();
    g.lineJoin = 'round';
    g.lineWidth = s * 0.035;
    g.strokeStyle = '#2b1f24';
    g.stroke();
  });

  readonly ring = this.draw(256, (g, s) => {
    const c = s / 2;
    g.beginPath();
    g.arc(c, c, s * 0.4, 0, Math.PI * 2);
    g.lineWidth = s * 0.07;
    g.strokeStyle = '#ffffff';
    g.stroke();
    g.beginPath();
    g.arc(c, c, s * 0.45, 0, Math.PI * 2);
    g.lineWidth = s * 0.02;
    g.strokeStyle = '#2b1f24';
    g.stroke();
  });

  /** 에다의 룬: 크림색 종이 원반 위에 청록 고리와 마름모, 네 방향 눈금. */
  readonly rune = this.draw(128, (g, s) => {
    const c = s / 2;
    g.beginPath();
    g.arc(c, c, s * 0.44, 0, Math.PI * 2);
    g.fillStyle = '#f6efdc';
    g.fill();
    g.lineWidth = s * 0.04;
    g.strokeStyle = '#2b1f24';
    g.stroke();
    g.beginPath();
    g.arc(c, c, s * 0.32, 0, Math.PI * 2);
    g.lineWidth = s * 0.07;
    g.strokeStyle = '#2fb7a8';
    g.stroke();
    g.fillStyle = '#2fb7a8';
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      g.fillRect(
        c + Math.cos(a) * s * 0.32 - s * 0.05,
        c + Math.sin(a) * s * 0.32 - s * 0.05,
        s * 0.1,
        s * 0.1,
      );
    }
    g.beginPath();
    g.moveTo(c, c - s * 0.15);
    g.lineTo(c + s * 0.15, c);
    g.lineTo(c, c + s * 0.15);
    g.lineTo(c - s * 0.15, c);
    g.closePath();
    g.fill();
  });

  /** 붉은 초승달. 큰 원에서 조금 비켜 난 원을 오려 낸 모양에 짙은 테두리. */
  readonly crescent = this.draw(256, (g, s) => {
    const c = s / 2;
    g.beginPath();
    g.arc(c, c, s * 0.44, 0, Math.PI * 2);
    g.arc(c + s * 0.17, c - s * 0.08, s * 0.37, 0, Math.PI * 2, true);
    g.fillStyle = '#ffffff';
    g.fill('evenodd');
    g.lineWidth = s * 0.025;
    g.strokeStyle = '#2b1f24';
    g.stroke();
  });

  /** 가늘고 긴 베기 자국. 가운데가 두껍고 양 끝이 뾰족하다. */
  readonly slash = this.draw(256, (g, s) => {
    g.beginPath();
    g.moveTo(s * 0.04, s * 0.5);
    g.quadraticCurveTo(s * 0.5, s * 0.36, s * 0.96, s * 0.5);
    g.quadraticCurveTo(s * 0.5, s * 0.58, s * 0.04, s * 0.5);
    g.fillStyle = '#ffffff';
    g.fill();
  });

  private draw(size: number, paint: (g: CanvasRenderingContext2D, size: number) => void): Texture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    paint(canvas.getContext('2d')!, size);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }
}

/**
 * 전투의 시각 효과를 장면에 띄운다: 맞은 자리의 종이 조각과 오려 낸 별, 배리어가 깨질 때의 고리, 날아가는 룬 탄.
 * 월드의 시간으로 움직이므로 히트 스톱이 걸리면 효과도 함께 멈춰, 맞은 순간의 별이 또렷하게 남는다.
 */
export class PaperEffects extends Entity implements BattleEffects {
  private readonly cuts = new PaperCuts();
  private sparks: Spark[] = [];

  constructor() {
    super(new Group());
  }

  burst(at: Readonly<Vec3>, kind: BurstKind, away: Readonly<Vec2>): void {
    const style = BURSTS[kind];
    const length = Math.hypot(away.x, away.z);
    const dir = length > 0 ? { x: away.x / length, z: away.z / length } : { x: 0, z: 0 };
    this.add(new Flare(this.cuts.star, style.flare, style.flareSize, at, 0.24, 1.2, 0.85));
    if (style.ring) this.add(new Flare(this.cuts.ring, style.ring, style.flareSize, at, 0.34, 0.35, 1.6));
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
      const color = style.colors[i % style.colors.length]!;
      const size = style.size * (0.6 + Math.random() * 0.8);
      const spin = (Math.random() - 0.5) * 18;
      this.add(new Shard(this.cuts.shard, color, size, at, velocity, 0.42 + Math.random() * 0.3, spin));
    }
  }

  launch(from: Readonly<Vec3>, to: Readonly<Vec3>): Flight {
    // 지팡이 끝에서 룬 고리가 퍼지며 탄이 나간다.
    this.add(new Flare(this.cuts.ring, BURSTS.rune.ring!, 0.95, from, 0.26, 0.3, 1.4));
    const bolt = new RuneBolt(
      this.cuts.rune,
      from,
      to,
      (at) => this.trail(at),
      (at, away) => this.burst(at, 'rune', away),
    );
    this.add(bolt);
    return bolt;
  }

  bloodMoon(at: Readonly<Vec3>): void {
    // 초승달은 대상 뒤 조금 위에 크게 떠올랐다가 천천히 옅어진다.
    const moon = { x: at.x, y: at.y + 0.6, z: at.z - 0.4 };
    this.add(new Flare(this.cuts.crescent, '#b3122e', 2.6, moon, 0.7, 0.5, 1.1));
    this.add(new Flare(this.cuts.crescent, '#ff8a8a', 1.6, moon, 0.45, 0.4, 0.9));
    // 세 번 엇갈려 찌른 자국.
    for (let i = 0; i < 3; i++) {
      const cut = new Flare(
        this.cuts.slash,
        i === 1 ? '#ffffff' : '#e23a4e',
        1.7,
        at,
        0.28 + i * 0.05,
        0.6,
        1.25,
      );
      cut.sprite.material.rotation = -0.5 + i * 0.5 + (Math.random() - 0.5) * 0.2;
      this.add(cut);
    }
  }

  drain(from: Readonly<Vec3>, to: Readonly<Vec3>): Flight {
    const motes: Mote[] = [];
    for (let i = 0; i < DRAIN_MOTES; i++) {
      const color = i % 3 === 0 ? '#ffd0d6' : i % 3 === 1 ? '#e23a4e' : '#8f1028';
      const side = (i % 2 === 0 ? 1 : -1) * (0.3 + Math.random() * 0.7);
      const mote = new Mote(
        this.cuts.shard,
        color,
        0.16 + Math.random() * 0.1,
        from,
        to,
        (i / DRAIN_MOTES) * DRAIN_SPREAD,
        side,
      );
      motes.push(mote);
      this.add(mote);
    }
    const arrive = new Flare(this.cuts.ring, '#e23a4e', 1.1, to, 0.3, 0.4, 1.3);
    let shown = false;
    const effects = this;
    return {
      get landed(): boolean {
        const done = motes.every((mote) => mote.landed);
        if (done && !shown) {
          shown = true;
          effects.add(arrive);
        }
        return done;
      },
    };
  }

  toll(at: Readonly<Vec3>): void {
    const ground = { x: at.x, y: at.y + 0.15, z: at.z };
    this.add(new Flare(this.cuts.ring, '#ffb25a', 2.4, ground, 0.42, 0.3, 1.8));
    this.add(new Flare(this.cuts.ring, '#bdb3a8', 3.2, ground, 0.6, 0.2, 1.4));
    this.add(new Flare(this.cuts.star, '#ffd49a', 1.6, { ...ground, y: ground.y + 0.4 }, 0.22, 1.1, 0.8));
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
      const speed = 3 + Math.random() * 3;
      const velocity = {
        x: Math.cos(angle) * speed,
        y: 3 + Math.random() * 3,
        z: Math.sin(angle) * speed * 0.6,
      };
      const color = i % 3 === 0 ? '#ff8a2a' : i % 3 === 1 ? '#8a7f78' : '#d9cfc4';
      this.add(
        new Shard(
          this.cuts.shard,
          color,
          0.18 + Math.random() * 0.14,
          ground,
          velocity,
          0.5 + Math.random() * 0.3,
          14,
        ),
      );
    }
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

  /** 룬 탄의 꼬리: 거의 떨어지지 않고 떠 있다가 사라지는 작은 청록 조각. */
  private trail(at: Readonly<Vec3>): void {
    const drift = {
      x: (Math.random() - 0.5) * 0.8,
      y: 0.3 + Math.random() * 0.5,
      z: (Math.random() - 0.5) * 0.4,
    };
    const color = BURSTS.rune.colors[Math.floor(Math.random() * BURSTS.rune.colors.length)]!;
    this.add(new Shard(this.cuts.shard, color, 0.12 + Math.random() * 0.1, at, drift, 0.38, 10, 0));
  }

  private add(spark: Spark): void {
    this.sparks.push(spark);
    this.root.add(spark.sprite);
  }
}
