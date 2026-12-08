import { LUCIEN_TOP_BODY } from '../../data/characters';
import { LUCIEN_CARDINAL } from '../../data/sprites';
import { PLAYER_START, TOWN_ISO, TOWN_TOP_BOUNDS, type PropPlacement } from '../../data/town';
import type { WalkableSpace } from '../capabilities';
import type { CharacterController } from '../control/controller';
import { CardinalHero } from '../entities/CardinalHero';
import type { Character } from '../entities/Character';
import { launchTime } from '../logic/animation';
import { CardinalFacing } from '../logic/facing';
import { isoView, type ViewAngle } from '../logic/view';
import type { SpriteSource, Staging } from './Staging';

/**
 * 아이소메트릭 시점(기본 구도). 탑뷰와 같은 높이에서 내려다보되 카메라를 45도 돌려,
 * 마을의 길과 건물이 화면에서 대각선으로 놓인다. 대각선 네 방향으로 그린 캐릭터와 맞는 시점이다.
 * 방향 고르기는 화면 기준이라, 아직 대각선 그림이 없는 인물은 앞·뒤·옆 그림을 그대로 쓴다.
 */
export class IsoStaging implements Staging {
  readonly angle: ViewAngle;
  readonly town = TOWN_ISO;
  readonly bounds = TOWN_TOP_BOUNDS;
  /** 탑뷰와 같은 거리. 캐릭터와 건물의 크기 비율을 그대로 둔다. */
  readonly viewHeight = 13.5;
  readonly heroHeight = LUCIEN_CARDINAL.height;
  readonly heroRadius = LUCIEN_TOP_BODY.radius;

  /**
   * elevationDegrees: 카메라가 지면에서 올라간 각도(기본 50도).
   * props: 광장에 세울 소품. 주지 않으면 건물만 있는 광장이다.
   */
  constructor(
    elevationDegrees?: number,
    readonly props: readonly PropPlacement[] = [],
  ) {
    this.angle = isoView(elevationDegrees);
  }

  async createHero(
    sprites: SpriteSource,
    space: WalkableSpace,
    controller: CharacterController,
  ): Promise<Character<string>> {
    const sprite = await sprites.create(LUCIEN_CARDINAL, 'flIdle');
    const facing = new CardinalFacing(this.angle.azimuth);
    return new CardinalHero(sprite, LUCIEN_TOP_BODY, space, controller, PLAYER_START, facing, {
      hasHurtArt: true,
      diagonalArt: true,
      dashWindUp: launchTime(LUCIEN_CARDINAL.clips.frDash),
    });
  }
}
