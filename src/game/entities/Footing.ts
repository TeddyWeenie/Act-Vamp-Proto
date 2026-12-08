import { Group } from 'three';
import type { BuildingLook } from '../../render/look';
import type { Obstacle } from '../capabilities';
import type { Footprint } from '../logic/movement';
import type { PropSite } from './Prop';
import { Entity } from './Entity';

/**
 * 서 있는 사람(주민, 기록관) 발밑의 자리: 길을 막고 땅에 둥근 그림자를 드리운다.
 * 그림은 따로 움직이는 인물(StandIn)이 맡고, 이것은 소품처럼 부딪히는 칸과 그림자만 맡는다.
 */
export class Footing extends Entity implements Obstacle {
  readonly footprint: Footprint;

  constructor(site: PropSite, look: Pick<BuildingLook, 'groundShadow'>) {
    super(new Group());
    const { x, z, block, shadow } = site;
    this.root.add(look.groundShadow({ x, z, ...shadow, fromProp: true }));
    this.footprint = {
      minX: x - block.width / 2,
      maxX: x + block.width / 2,
      minZ: z - block.depth / 2,
      maxZ: z + block.depth / 2,
    };
  }
}
