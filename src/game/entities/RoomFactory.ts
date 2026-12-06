import type { TextureLibrary } from '../../render/TextureLibrary';
import type { GroundLook } from '../../render/look';
import { Room, type RoomSpec } from './Room';

/** 건물 안의 방을 세워 주는 것. 이야기는 이 약속만 보고 방을 주문한다. */
export interface RoomSource {
  room(spec: RoomSpec): Promise<Room>;
}

/** 방의 바닥과 벽 그림을 불러와 방을 세운다. */
export class RoomFactory implements RoomSource {
  constructor(
    private readonly textures: TextureLibrary,
    private readonly look: GroundLook,
    /** 카메라를 수직축으로 돌린 각(라디안). 방이 카메라 쪽 옆벽을 낮출지 정한다. */
    private readonly azimuth = 0,
  ) {}

  async room(spec: RoomSpec): Promise<Room> {
    const [floor, wall] = await Promise.all([this.textures.load(spec.floor), this.textures.load(spec.wall)]);
    // 바닥은 반복해서 깔므로 반복 설정을 바꾼다. 다른 곳과 함께 쓰는 그림을 건드리지 않도록 복사본을 쓴다.
    return new Room(spec, floor.clone(), wall, this.look, this.azimuth);
  }
}
