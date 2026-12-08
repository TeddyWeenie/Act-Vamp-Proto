import { Group } from 'three';
import { describe, expect, it } from 'vitest';
import {
  EDDA_CARDINAL,
  LUCIEN_CARDINAL,
  SENTINEL,
  WOLF_CARDINAL,
  type CardinalClip,
  type FigureClip,
} from '../src/data/sprites';
import { StandIn } from '../src/game/entities/StandIn';
import type { WalkableSpace, SpriteAnimator } from '../src/game/capabilities';
import type { CharacterController, MoveIntent } from '../src/game/control/controller';
import { CardinalHero, type CardinalHeroOptions } from '../src/game/entities/CardinalHero';
import { frameAt, launchTime } from '../src/game/logic/animation';
import { CardinalFacing } from '../src/game/logic/facing';
import { LUNGE_PACE } from '../src/game/states/characterStates';
import { cardinalFacingFromMove, cardinalFacingToward, type Facing } from '../src/game/logic/movement';
import { groundToScreen, inputToGround, topView, towardCamera } from '../src/game/logic/view';

const TOP = topView();
const FRONT: Facing = { back: false, left: true, side: false };
const move = (ix: number, iy: number) => inputToGround(ix, iy, TOP.azimuth);
const facing = (ix: number, iy: number, previous = FRONT) =>
  cardinalFacingFromMove(move(ix, iy), previous, TOP.azimuth);

describe('비스듬한 탑뷰의 방향 계산', () => {
  it('화면의 위아래좌우가 지면의 축과 나란하다', () => {
    expect(move(1, 0).x).toBeCloseTo(1, 6);
    expect(move(1, 0).z).toBeCloseTo(0, 6);
    expect(move(0, 1).x).toBeCloseTo(0, 6);
    expect(move(0, 1).z).toBeCloseTo(-1, 6);
    expect(groundToScreen({ x: 0, z: 1 }, TOP.azimuth).up).toBeCloseTo(-1, 6);
  });

  it('카메라는 돌아가지 않고 남쪽 위에서 내려다본다', () => {
    const cam = towardCamera(TOP.elevation, TOP.azimuth);
    expect(cam.x).toBeCloseTo(0, 6);
    expect(cam.z).toBeGreaterThan(0);
    expect(cam.y).toBeGreaterThan(0);
  });
});

describe('4방향 고르기', () => {
  it('아래로 걸으면 앞모습, 위로 걸으면 뒷모습이다', () => {
    expect(facing(0, -1)).toMatchObject({ back: false, side: false });
    expect(facing(0, 1)).toMatchObject({ back: true, side: false });
  });

  it('옆으로 걸으면 옆모습이고 걷는 쪽을 본다', () => {
    expect(facing(1, 0)).toMatchObject({ side: true, left: false });
    expect(facing(-1, 0)).toMatchObject({ side: true, left: true });
  });

  it('대각선으로 걸으면 보던 축을 유지해서 그림이 떨리지 않는다', () => {
    expect(facing(1, 1, FRONT)).toMatchObject({ side: false, back: true });
    const side: Facing = { back: false, left: false, side: true };
    expect(facing(1, 1, side)).toMatchObject({ side: true, left: false });
    expect(facing(-1, -1, side)).toMatchObject({ side: true, left: true });
  });

  it('제자리에서 딱 대각선 쪽을 보라고 하면 직전 방향과 상관없이 옆모습을 고른다', () => {
    const side: Facing = { back: false, left: false, side: true };
    for (const previous of [FRONT, side]) {
      expect(cardinalFacingToward({ x: 1, z: 1 }, previous, TOP.azimuth)).toMatchObject({
        side: true,
        left: false,
      });
      expect(cardinalFacingToward({ x: -1, z: -1 }, previous, TOP.azimuth)).toMatchObject({
        side: true,
        left: true,
      });
    }
    // 대각선이 아니면 걸을 때와 같다.
    expect(cardinalFacingToward({ x: 0, z: 1 }, side, TOP.azimuth)).toMatchObject({
      side: false,
      back: false,
    });
  });

  it('멈춰 있으면 방향이 바뀌지 않는다', () => {
    const side: Facing = { back: true, left: true, side: true };
    expect(cardinalFacingFromMove({ x: 0, z: 0 }, side, TOP.azimuth)).toBe(side);
  });
});

class FakeSprite implements SpriteAnimator<CardinalClip> {
  flashes = 0;
  flash(): void {
    this.flashes++;
  }
  readonly root = new Group();
  clip: CardinalClip = 'frontIdle';
  finished = false;
  left = false;
  play(clip: CardinalClip): void {
    this.clip = clip;
  }
  setOpacity(): void {}
  leaveAfterimage(): void {}
  faceLeft(left: boolean): void {
    this.left = left;
  }
  setPosition(_x?: number, _z?: number): void {}
  update(): void {}
}

class ScriptedController implements CharacterController {
  intent: MoveIntent | null = null;
  attack = false;
  moveIntent(): MoveIntent | null {
    return this.intent;
  }
  takeAttack(): boolean {
    const queued = this.attack;
    this.attack = false;
    return queued;
  }
  stop(): void {}
}

const openField: WalkableSpace = {
  move: (from, dir, distance) => ({ x: from.x + dir.x * distance, z: from.z + dir.z * distance }),
  clamp: (point) => ({ ...point }),
  heightAt: () => 0,
};

function setup(hasHurtArt = false, options: CardinalHeroOptions = {}) {
  const sprite = new FakeSprite();
  const controller = new ScriptedController();
  const hero = new CardinalHero(
    sprite,
    { speed: 4, radius: 0.4, height: 2 },
    openField,
    controller,
    { x: 0, z: 0 },
    new CardinalFacing(TOP.azimuth),
    { hasHurtArt, ...options },
  );
  const walk = (ix: number, iy: number) => {
    controller.intent = { dir: move(ix, iy), maxDistance: Infinity };
    hero.update(0.1);
    hero.update(0.1);
  };
  const stop = () => {
    controller.intent = null;
    hero.update(0.1);
  };
  const attack = () => {
    controller.attack = true;
    hero.update(0.1);
    hero.update(0.1);
  };
  return { sprite, hero, walk, stop, attack };
}

describe('4방향 주인공', () => {
  it('걷는 방향마다 그 방향의 걷기 그림을 쓴다', () => {
    const { sprite, walk } = setup();
    walk(0, -1);
    expect(sprite.clip).toBe('frontWalk');
    walk(0, 1);
    expect(sprite.clip).toBe('backWalk');
    walk(1, 0);
    expect(sprite.clip).toBe('rightWalk');
    expect(sprite.left).toBe(false);
    walk(-1, 0);
    expect(sprite.clip).toBe('leftWalk');
    expect(sprite.left).toBe(true);
  });

  it('멈추거나 공격해도 보던 방향의 그림을 쓴다', () => {
    const { sprite, walk, stop, attack } = setup();
    walk(-1, 0);
    stop();
    expect(sprite.clip).toBe('leftIdle');
    attack();
    expect(sprite.clip).toBe('leftAttack');
    expect(sprite.left).toBe(true);

    const right = setup();
    right.walk(1, 0);
    right.stop();
    expect(right.sprite.clip).toBe('rightIdle');
    right.attack();
    expect(right.sprite.clip).toBe('rightAttack');
    expect(right.sprite.left).toBe(false);

    const second = setup();
    second.walk(0, 1);
    second.attack();
    expect(second.sprite.clip).toBe('backAttack');
  });

  it('대각선 쪽을 보고 공격하면 그 대각선의 공격 그림을 쓴다', () => {
    const cases: [number, number, CardinalClip][] = [
      [1, -1, 'frAttack'],
      [-1, -1, 'flAttack'],
      [1, 1, 'brAttack'],
      [-1, 1, 'blAttack'],
    ];
    for (const [ix, iy, clip] of cases) {
      const { sprite, walk, stop, attack } = setup();
      walk(ix, iy);
      stop();
      attack();
      expect(sprite.clip).toBe(clip);
    }
  });
});

describe('맞았을 때 움찔하기', () => {
  it('맞는 그림이 있으면 적 쪽(오른쪽)을 볼 때 움찔하고, 그림이 끝나면 다시 선다', () => {
    const { sprite, hero, walk, stop } = setup(true);
    walk(1, 0);
    stop();
    hero.wince();
    expect(sprite.clip).toBe('rightHurt');
    sprite.finished = true;
    hero.update(0.1);
    expect(sprite.clip).toBe('rightIdle');
  });

  it('맞는 그림이 없는 방향이나 그림이 없는 인물은 자세를 바꾸지 않는다', () => {
    const left = setup(true);
    left.walk(-1, 0);
    left.stop();
    left.hero.wince();
    expect(left.sprite.clip).toBe('leftIdle');

    const plain = setup();
    plain.walk(1, 0);
    plain.stop();
    plain.hero.wince();
    expect(plain.sprite.clip).toBe('rightIdle');
  });
});

describe('대각선 그림을 쓰는 주인공(아이소메트릭)', () => {
  const diagonalHero = () => setup(false, { diagonalArt: true });

  it('대각선으로 걷고 서면 그 대각선의 걷기·대기 그림을 쓴다', () => {
    const cases: [number, number, string][] = [
      [1, -1, 'fr'],
      [-1, -1, 'fl'],
      [1, 1, 'br'],
      [-1, 1, 'bl'],
    ];
    for (const [ix, iy, dir] of cases) {
      const { sprite, walk, stop } = diagonalHero();
      walk(ix, iy);
      expect(sprite.clip).toBe(`${dir}Walk`);
      stop();
      expect(sprite.clip).toBe(`${dir}Idle`);
    }
  });

  it('가로·세로로 걸어도 직전 쪽을 합쳐 가장 가까운 대각선 그림을 쓴다', () => {
    const { sprite, walk } = diagonalHero();
    walk(-1, -1);
    walk(0, 1);
    expect(sprite.clip).toBe('blWalk');
    walk(1, 0);
    expect(sprite.clip).toBe('brWalk');
  });

  it('무기를 들면(전투) 서 있을 때 전투 대기 그림이고, 거두면 다시 맵 대기 그림이다', () => {
    const { sprite, hero, walk, stop } = diagonalHero();
    walk(1, -1);
    stop();
    hero.setArmed(true);
    expect(sprite.clip).toBe('frReady');
    hero.show('lunge');
    expect(sprite.clip).toBe('frDash');
    hero.show('run');
    expect(sprite.clip).toBe('frRun');
    hero.show('idle');
    hero.setArmed(false);
    expect(sprite.clip).toBe('frIdle');
  });
});

describe('달려들기 전에 힘 모으기', () => {
  it('힘을 모으는 동안은 제자리에 있다가 그 뒤에 나간다', () => {
    const sprite = new FakeSprite();
    const controller = new ScriptedController();
    const hero = new CardinalHero(
      sprite,
      { speed: 4, radius: 0.4, height: 2 },
      openField,
      controller,
      { x: 0, z: 0 },
      new CardinalFacing(TOP.azimuth),
      { diagonalArt: true, dashWindUp: 0.3 },
    );
    controller.intent = { dir: { x: 1, z: 0 }, maxDistance: Infinity, pace: LUNGE_PACE };
    hero.update(0.1);
    hero.update(0.1);
    expect(hero.position.x).toBe(0);
    expect(sprite.clip).toMatch(/Dash$/);
    for (let i = 0; i < 3; i++) hero.update(0.1);
    expect(hero.position.x).toBeGreaterThan(0);
  });
});

describe('한 번에 날아드는 돌진', () => {
  class TrailSprite extends FakeSprite {
    at = { x: 0, z: 0 };
    readonly ghosts: { x: number; z: number }[] = [];
    override setPosition(x: number, z: number): void {
      this.at = { x, z };
    }
    override leaveAfterimage(): void {
      this.ghosts.push({ ...this.at });
    }
  }

  function lunger(pace: number) {
    const sprite = new TrailSprite();
    const controller = new ScriptedController();
    const hero = new CardinalHero(
      sprite,
      { speed: 4, radius: 0.4, height: 2 },
      openField,
      controller,
      { x: 0, z: 0 },
      new CardinalFacing(TOP.azimuth),
      { diagonalArt: true, dashWindUp: 0.2 },
    );
    // 5만큼 떨어진 자리까지 가는 길(GoTo처럼 남은 거리만큼만 간다).
    controller.moveIntent = () =>
      hero.position.x < 5 ? { dir: { x: 1, z: 0 }, maxDistance: 5 - hero.position.x, pace } : null;
    return { hero, sprite };
  }

  it('대쉬 그림이 있는 인물만 돌진한다', () => {
    expect(lunger(LUNGE_PACE).hero.lunges).toBe(true);
    const plain = setup(false, { diagonalArt: true });
    expect(plain.hero.lunges).toBe(false);
  });

  it('힘을 모은 뒤 한두 프레임 만에 붙고, 지나온 길에 고른 간격으로 잔상을 남긴다', () => {
    const { hero, sprite } = lunger(LUNGE_PACE);
    hero.update(0.05); // 서 있다가 걷기 상태로
    hero.update(0.15);
    expect(hero.position.x).toBe(0);
    expect(sprite.ghosts).toHaveLength(0);
    let frames = 0;
    while (hero.position.x === 0 && frames < 10) (hero.update(1 / 30), frames++);
    // 박차고 나서 30fps 세 프레임 안에 5만큼 떨어진 자리에 닿는다(초당 48).
    for (let i = 0; i < 3; i++) hero.update(1 / 30);
    expect(hero.position.x).toBeCloseTo(5);
    expect(sprite.ghosts.length).toBeGreaterThanOrEqual(4);
    expect(sprite.ghosts[0]!.x).toBe(0);
    const gaps = sprite.ghosts.slice(1).map((g, i) => g.x - sprite.ghosts[i]!.x);
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0]!);
    // 잔상을 남긴 뒤 그림은 다시 몸 자리로 돌아온다.
    expect(sprite.at.x).toBeCloseTo(hero.position.x);
  });

  it('박차고 나가는 순간 한 번, 그 자리와 가는 쪽을 알린다(바람 이펙트 자리)', () => {
    const { hero } = lunger(LUNGE_PACE);
    const launches: { from: { x: number }; dir: { x: number } }[] = [];
    hero.onNextLaunch((from, dir) => launches.push({ from, dir }));
    for (let i = 0; i < 12; i++) hero.update(1 / 30);
    expect(launches).toHaveLength(1);
    expect(launches[0]!.from.x).toBe(0);
    expect(launches[0]!.dir.x).toBe(1);
  });

  it('제자리로 돌아오는 달리기는 힘 모으기 없이 바로 뛰고, 달리기 그림을 쓰며 잔상을 남기지 않는다', () => {
    const { hero, sprite } = lunger(2.4);
    hero.update(0.05);
    hero.update(0.05);
    expect(hero.position.x).toBeGreaterThan(0);
    expect(sprite.clip).toMatch(/Run$/);
    for (let i = 0; i < 20; i++) hero.update(0.05);
    expect(sprite.ghosts).toHaveLength(0);
  });
});

describe('대각선 기본 동작 그림 표', () => {
  const sheets = { LUCIEN_CARDINAL, WOLF_CARDINAL, EDDA_CARDINAL };
  for (const [name, sheet] of Object.entries(sheets)) {
    it(`${name}: 네 방향의 같은 동작은 길이·빠르기·크기가 같고 서로 다른 그림이다`, () => {
      for (const motion of ['Idle', 'Walk', 'Ready', 'Run', 'Dash'] as const) {
        const clips = (['fr', 'fl', 'br', 'bl'] as const).map((d) => sheet.clips[`${d}${motion}`]);
        for (const clip of clips) {
          expect(clip.frames).toBe(clips[0]!.frames);
          expect(clip.fps).toBe(clips[0]!.fps);
          expect(clip.scale).toBe(clips[0]!.scale);
          expect(clip.loop).toBe(clips[0]!.loop);
          expect(clip.holds).toEqual(clips[0]!.holds);
          expect(clip.faces).toBe('center');
        }
        expect(new Set(clips.map((c) => c.url)).size).toBe(4);
      }
    });

    it(`${name}: 전투 대기와 공격은 같은 크기로 보여 공격으로 넘어갈 때 튀지 않는다`, () => {
      for (const d of ['fr', 'fl', 'br', 'bl'] as const) {
        expect(sheet.clips[`${d}Ready`].scale).toBe(sheet.clips[`${d}Attack`].scale);
        expect(sheet.clips[`${d}Ready`].footMargin).toBe(sheet.clips[`${d}Attack`].footMargin);
      }
    });
  }

  it('대쉬는 달리기가 아니라 한 번 튀어 나가 날기 칸에서 멈추는 키 포즈다', () => {
    for (const sheet of [LUCIEN_CARDINAL, WOLF_CARDINAL]) {
      const dash = sheet.clips.frDash;
      expect(dash.loop).toBe(false);
      expect(dash.launch).toBe(dash.frames - 1);
      expect(launchTime(dash)).toBeCloseTo(0.35);
      expect(frameAt(dash, 5)).toBe(dash.frames - 1);
    }
    expect(launchTime(EDDA_CARDINAL.clips.frDash)).toBe(0);
  });

  it('원거리형 에다는 대쉬 그림이 없어 걷기 그림으로 움직인다', () => {
    expect(EDDA_CARDINAL.clips.frDash.url).toBe(EDDA_CARDINAL.clips.frWalk.url);
    expect(EDDA_CARDINAL.clips.frRun.url).toBe(EDDA_CARDINAL.clips.frWalk.url);
    expect(WOLF_CARDINAL.clips.frDash.url).not.toBe(WOLF_CARDINAL.clips.frWalk.url);
  });
});

describe('탑뷰 시안 스프라이트 표', () => {
  const VIEWS = ['front', 'back', 'left', 'right'] as const;

  it('네 방향의 같은 자세는 길이와 빠르기가 같다', () => {
    for (const pose of ['Idle', 'Walk', 'Attack'] as const) {
      const [front, ...others] = VIEWS.map((view) => LUCIEN_CARDINAL.clips[`${view}${pose}`]);
      for (const clip of others) {
        expect(clip.frames).toBe(front.frames);
        expect(clip.fps).toBe(front.fps);
        expect(clip.loop).toBe(front.loop);
      }
    }
  });

  it('칼 든 손이 바뀌지 않도록 어떤 그림도 뒤집지 않는다', () => {
    for (const [name, clip] of Object.entries(LUCIEN_CARDINAL.clips)) {
      const expected = name.startsWith('left') ? 'left' : name.startsWith('right') ? 'right' : 'center';
      expect(clip.faces).toBe(expected);
    }
  });

  it('대각선 네 방향 공격은 같은 길이·빠르기이고 서로 다른 칸을 쓴다', () => {
    const diag = (['fr', 'fl', 'br', 'bl'] as const).map((d) => LUCIEN_CARDINAL.clips[`${d}Attack`]);
    for (const clip of diag) {
      expect(clip.frames).toBe(diag[0]!.frames);
      expect(clip.fps).toBe(diag[0]!.fps);
      expect(clip.loop).toBe(false);
      expect(clip.impact).toBeDefined();
    }
    expect(new Set(diag.map((c) => c.url)).size).toBe(4);
  });

  it('왼쪽과 오른쪽은 서로 다른 그림 파일을 쓴다', () => {
    for (const pose of ['Idle', 'Walk', 'Attack'] as const) {
      expect(LUCIEN_CARDINAL.clips[`left${pose}`].url).not.toBe(LUCIEN_CARDINAL.clips[`right${pose}`].url);
    }
  });
});

describe('대각선 그림을 쓰는 적(아이소메트릭 대형)', () => {
  const foe = (diagonalArt: boolean) => {
    const sprite = new FakeSprite();
    const controller = new ScriptedController();
    const body = new StandIn(
      sprite as unknown as SpriteAnimator<FigureClip>,
      { speed: 4, radius: 0.4, height: 2 },
      openField,
      controller,
      { x: 0, z: 0 },
      new CardinalFacing(TOP.azimuth),
      { diagonalArt, dashWindUp: diagonalArt ? launchTime(SENTINEL.clips.frDash) : 0 },
    );
    return { sprite, controller, body };
  };

  it('처음 나타날 때부터 대각선 대기 그림이다(예전 한쪽 그림이 보이지 않는다)', () => {
    expect(foe(true).sprite.clip).toMatch(/^(fr|fl|br|bl)Idle$/);
  });

  it('동료와 같은 규칙으로 대각선 기본 동작을 고른다: 걷기, 대기, 전투 대기, 대쉬, 공격', () => {
    const { sprite, controller, body } = foe(true);
    controller.intent = { dir: move(-1, -1), maxDistance: Infinity };
    body.update(0.1);
    body.update(0.1);
    expect(sprite.clip).toBe('flWalk');
    controller.intent = null;
    body.update(0.1);
    expect(sprite.clip).toBe('flIdle');
    body.setArmed(true);
    expect(sprite.clip).toBe('flReady');
    body.show('lunge');
    expect(sprite.clip).toBe('flDash');
    body.show('attack');
    expect(sprite.clip).toBe('flAttack');
    expect(body.lunges).toBe(true);
  });

  it('대각선 그림을 끄면 예전처럼 한쪽 그림을 쓴다(위에서 내려다보는 대형, 대장장이)', () => {
    const { sprite, controller, body } = foe(false);
    controller.intent = { dir: move(-1, -1), maxDistance: Infinity };
    body.update(0.1);
    body.update(0.1);
    expect(sprite.clip).toBe('walk');
    expect(body.lunges).toBe(false);
  });
});
