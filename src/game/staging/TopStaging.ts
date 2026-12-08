import { LUCIEN_TOP_BODY } from '../../data/characters';
import { LUCIEN_CARDINAL } from '../../data/sprites';
import { PLAYER_START, TOWN_TOP, TOWN_TOP_BOUNDS, type PropPlacement } from '../../data/town';
import type { WalkableSpace } from '../capabilities';
import type { CharacterController } from '../control/controller';
import { CardinalHero } from '../entities/CardinalHero';
import type { Character } from '../entities/Character';
import { CardinalFacing } from '../logic/facing';
import { topView, type ViewAngle } from '../logic/view';
import type { SpriteSource, Staging } from './Staging';

/**
 * 비스듬한 탑뷰(?view=top, 비교용). 카메라를 돌리지 않고 위에서 비스듬히 내려다본다.
 * 주인공은 앞, 뒤, 왼쪽, 오른쪽 그림을 따로 쓴다.
 */
export class TopStaging implements Staging {
  readonly angle: ViewAngle;
  readonly town = TOWN_TOP;
  readonly bounds = TOWN_TOP_BOUNDS;
  /** 캐릭터가 화면 높이의 1/8쯤으로 보이는 거리. 건물과 한 그림으로 읽히게 한다. */
  readonly viewHeight = 13.5;
  readonly heroHeight = LUCIEN_CARDINAL.height;
  readonly heroRadius = LUCIEN_TOP_BODY.radius;

  /**
   * elevationDegrees: 카메라가 지면에서 올라간 각도. 클수록 지붕이 많이 보이고 벽이 적게 보인다.
   * props: 광장에 세울 소품. 주지 않으면 건물만 있는 광장이다.
   */
  constructor(
    elevationDegrees?: number,
    readonly props: readonly PropPlacement[] = [],
  ) {
    this.angle = topView(elevationDegrees);
  }

  async createHero(
    sprites: SpriteSource,
    space: WalkableSpace,
    controller: CharacterController,
  ): Promise<Character<string>> {
    const sprite = await sprites.create(LUCIEN_CARDINAL, 'frontIdle');
    const facing = new CardinalFacing(this.angle.azimuth);
    // 리시엔은 맞는 그림이 있다(전투에서 서는 오른쪽).
    return new CardinalHero(sprite, LUCIEN_TOP_BODY, space, controller, PLAYER_START, facing, {
      hasHurtArt: true,
    });
  }
}
