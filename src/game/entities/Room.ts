import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three';
import type { GroundLook } from '../../render/look';
import type { WalkArea } from '../capabilities';
import type { Bounds } from '../logic/movement';
import type { Vec2 } from '../logic/view';
import { Entity } from './Entity';

/** 건물 안 방 하나의 크기와 그림. */
export interface RoomSpec {
  /** 방바닥 가운데의 월드 위치. 마을과 겹치지 않게 멀리 둔다. */
  readonly centre: Vec2;
  readonly width: number;
  readonly depth: number;
  /** 안쪽 벽의 높이. */
  readonly wallHeight: number;
  /** 바닥 그림과 그 한 장이 덮는 월드 크기. */
  readonly floor: string;
  readonly floorTile: number;
  /** 안쪽 벽을 정면에서 그린 그림 한 장. 벽 전체에 늘여 붙인다. */
  readonly wall: string;
  /** 캐릭터가 벽에 붙지 않도록 안쪽 벽 앞에 두는 여유. */
  readonly wallGap: number;
}

/** 옆벽 기둥의 두께와 색. 위에서 내려다보면 방을 감싸는 어두운 테두리로 보인다. */
const SIDE_THICKNESS = 0.5;
const SIDE_COLOR = 0x3a2820;
/** 카메라 쪽 옆벽을 낮춰 세울 때의 높이. 방의 테두리만 보이고 안의 캐릭터와 가구는 가리지 않는다. */
const NEAR_SIDE_HEIGHT = 0.35;

/**
 * 건물 안의 방(인형의 집처럼 앞이 트인 방). 바닥, 안쪽 벽, 좌우 벽 기둥으로 이루어진다.
 * 카메라가 앞쪽 위에서 내려다보므로 앞벽은 세우지 않는다. 앞벽이 있으면 방 안의 캐릭터를 가린다.
 * 카메라를 옆으로 돌린 시점(아이소메트릭)에서는 카메라 쪽 옆벽도 방 안을 가리므로 문턱 높이로 낮춘다.
 * 걸을 수 있는 구역(walkArea)을 알려 주면 월드가 충돌 지도에 따로 떨어진 구역으로 등록한다.
 */
export class Room extends Entity implements WalkArea {
  readonly walkArea: Bounds;

  constructor(
    private readonly spec: RoomSpec,
    floor: Texture,
    wall: Texture,
    look: GroundLook,
    /** 카메라를 수직축으로 돌린 각(라디안). 0이 아니면 카메라 쪽 옆벽을 낮춘다. */
    azimuth = 0,
  ) {
    super(new Group());
    const { centre, width, depth, wallHeight } = spec;
    const back = centre.z - depth / 2;

    floor.colorSpace = SRGBColorSpace;
    floor.wrapS = floor.wrapT = RepeatWrapping;
    floor.repeat.set(width / spec.floorTile, depth / spec.floorTile);
    // 반복 방식을 바꿨으므로 그림을 다시 올리게 한다.
    floor.needsUpdate = true;
    const floorGeometry = new PlaneGeometry(width, depth);
    floorGeometry.rotateX(-Math.PI / 2);
    const floorMesh = new Mesh(floorGeometry, look.groundMaterial(floor));
    floorMesh.position.set(centre.x, 0, centre.z);
    this.root.add(floorMesh);

    wall.colorSpace = SRGBColorSpace;
    const wallMesh = new Mesh(new PlaneGeometry(width, wallHeight), new MeshBasicMaterial({ map: wall }));
    wallMesh.position.set(centre.x, wallHeight / 2, back);
    this.root.add(wallMesh);

    const sideMaterial = new MeshBasicMaterial({ color: SIDE_COLOR });
    // 카메라가 있는 쪽(-1 왼쪽, 1 오른쪽, 0 정면). 화면 가로세로가 지면 축과 나란하면 양쪽 다 높게 세운다.
    const nearSide = Math.abs(Math.sin(azimuth)) < 1e-6 ? 0 : Math.sign(Math.sin(azimuth));
    for (const side of [-1, 1]) {
      const height = side === nearSide ? NEAR_SIDE_HEIGHT : wallHeight;
      const post = new Mesh(new BoxGeometry(SIDE_THICKNESS, height, depth + SIDE_THICKNESS), sideMaterial);
      post.position.set(
        centre.x + side * (width / 2 + SIDE_THICKNESS / 2),
        height / 2,
        centre.z - SIDE_THICKNESS / 2,
      );
      this.root.add(post);
    }

    this.walkArea = {
      minX: centre.x - width / 2,
      maxX: centre.x + width / 2,
      minZ: back + spec.wallGap,
      maxZ: centre.z + depth / 2,
    };
  }

  /** 방 가운데. 카메라를 옮길 때 쓴다. */
  get centre(): Readonly<Vec2> {
    return this.spec.centre;
  }
}
