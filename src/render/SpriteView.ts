import { Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Texture } from 'three';
import { CELL, FIGURE_HEIGHT, FOOT_MARGIN, type SpriteSheet } from '../data/sprites';
import type { SpriteAnimator } from '../game/capabilities';
import { frameAt, isFinished } from '../game/logic/animation';
import type { ViewAngle } from '../game/logic/view';
import { ORDER, type SpriteLook } from './look';

/** 번쩍임이 가장 밝을 때의 불투명도. 1이면 그림이 완전히 하얀 실루엣이 된다. */
const FLASH_PEAK = 0.85;

/** 잔상이 남아 있는 시간(초), 처음 불투명도, 덧입히는 빛깔(살짝 푸른 흰빛이라 몸보다 가볍게 보인다). */
const AFTERIMAGE_LIFE = 0.24;
const AFTERIMAGE_OPACITY = 0.5;
const AFTERIMAGE_TINT = new Color(0.62, 0.78, 1);

/** 몸이 떠난 자리에 남은 모습 한 장. 그 순간의 칸을 그대로 들고 옅어지다 사라진다. */
interface Afterimage {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  left: number;
}

/**
 * 그림의 모양(알파)만 빌려 하얗게 칠하는 재질. 맞은 순간 덮어 그려 번쩍이게 한다.
 * 그림 재질은 화면 느낌(look)이 꾸미므로 건드리지 않고, 이것을 그 위에 한 겹 더 얹는다.
 */
function flashMaterial(map: Texture): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    opacity: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\n\tdiffuseColor.rgb = vec3(1.0);',
    );
  };
  return material;
}

/**
 * 3D 장면 안에 세운 2D 동작 그림.
 * 평면을 지면에 수직으로 세우고 카메라 쪽으로만 돌려 둔다. 수직으로 서 있어야 벽 앞뒤에서 깊이가 맞는다.
 * 위에서 내려다보면 세로가 눌려 보이므로, 가로를 같은 비율로 줄여 원래 그림 비율을 유지한다.
 */
export class SpriteView<Name extends string> implements SpriteAnimator<Name> {
  readonly root = new Group();
  private readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  /** 그림과 같은 자리, 같은 크기로 겹쳐 둔 하얀 실루엣. 평소에는 감춰 둔다. */
  private readonly glow: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private flashLeft = 0;
  private flashSpan = 0;
  private readonly cellHeight: number;
  private readonly cellWidth: number;
  private current: Name;
  private time = 0;
  private left = false;
  private shownFrame = -1;
  /** 옅게 할 재질과 그 원래 불투명도(그림, 발밑 그림자). 번쩍임 재질은 따로 다룬다. */
  private readonly afterimages: Afterimage[] = [];
  private readonly fadeable: { material: { opacity: number; transparent: boolean }; base: number }[] = [];

  constructor(
    private readonly sheet: SpriteSheet<Name>,
    private readonly textures: Readonly<Record<Name, Texture>>,
    first: Name,
    look: SpriteLook,
    angle: ViewAngle,
  ) {
    this.current = first;
    this.cellHeight = (sheet.height * CELL) / FIGURE_HEIGHT;
    this.cellWidth = this.cellHeight * Math.cos(angle.elevation);

    // 발 기준선이 원점에 오도록 평면을 올려 둔다. 크기를 바꿔도 발 위치는 그대로다.
    const geometry = new PlaneGeometry(1, 1);
    geometry.translate(0, 0.5 - FOOT_MARGIN / CELL, 0);
    this.mesh = new Mesh(geometry, look.spriteMaterial(textures[first]));
    this.mesh.rotation.y = angle.azimuth;
    this.mesh.renderOrder = ORDER.sprite;
    this.root.add(this.mesh);

    // 실루엣은 그림의 자식이라 크기, 자리, 프레임(텍스처 좌표)을 그대로 따라간다.
    this.glow = new Mesh(geometry, flashMaterial(textures[first]));
    this.glow.renderOrder = ORDER.sprite;
    this.glow.visible = false;
    this.mesh.add(this.glow);

    this.root.add(look.footShadow(sheet.height));
    this.root.traverse((node) => {
      if (node === this.glow || !(node instanceof Mesh)) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) this.fadeable.push({ material, base: material.opacity });
    });

    this.apply();
  }

  get clip(): Name {
    return this.current;
  }

  get finished(): boolean {
    return isFinished(this.sheet.clips[this.current], this.time);
  }

  play(name: Name, restart = false): void {
    if (name === this.current && !restart) return;
    this.current = name;
    this.time = 0;
    this.mesh.material.map = this.textures[name];
    this.glow.material.map = this.textures[name];
    this.shownFrame = -1;
    this.apply();
  }

  faceLeft(left: boolean): void {
    if (left === this.left) return;
    this.left = left;
    this.shownFrame = -1;
    this.apply();
  }

  setOpacity(opacity: number): void {
    for (const { material, base } of this.fadeable) {
      material.opacity = base * opacity;
      material.transparent = true;
    }
  }

  setPosition(x: number, z: number, height: number): void {
    this.root.position.set(x, height, z);
  }

  leaveAfterimage(): void {
    const stage = this.root.parent;
    if (!stage) return;
    // 텍스처는 칸 좌표를 품고 있으니 복사해 두어야 몸이 다음 칸으로 넘어가도 잔상의 칸이 그대로다(그림 자체는 같이 쓴다).
    const map = this.mesh.material.map!.clone();
    const material = new MeshBasicMaterial({
      map,
      color: AFTERIMAGE_TINT,
      transparent: true,
      depthWrite: false,
      opacity: AFTERIMAGE_OPACITY,
    });
    const mesh = new Mesh(this.mesh.geometry, material);
    mesh.renderOrder = ORDER.sprite;
    mesh.rotation.copy(this.mesh.rotation);
    mesh.scale.copy(this.mesh.scale);
    mesh.position.copy(this.root.position);
    mesh.position.y += this.mesh.position.y;
    stage.add(mesh);
    this.afterimages.push({ mesh, left: AFTERIMAGE_LIFE });
  }

  flash(seconds: number): void {
    this.flashLeft = seconds;
    this.flashSpan = seconds;
    this.showFlash();
  }

  update(dt: number): void {
    this.time += dt;
    if (this.flashLeft > 0) {
      this.flashLeft = Math.max(0, this.flashLeft - dt);
      this.showFlash();
    }
    this.fadeAfterimages(dt);
    this.apply();
  }

  /** 잔상을 옅게 하고, 다 옅어진 것은 장면에서 빼고 버린다. */
  private fadeAfterimages(dt: number): void {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const ghost = this.afterimages[i]!;
      ghost.left -= dt;
      if (ghost.left > 0) {
        ghost.mesh.material.opacity = AFTERIMAGE_OPACITY * (ghost.left / AFTERIMAGE_LIFE);
        continue;
      }
      ghost.mesh.removeFromParent();
      ghost.mesh.material.map?.dispose();
      ghost.mesh.material.dispose();
      this.afterimages.splice(i, 1);
    }
  }

  /** 처음 절반은 가장 밝게 두고, 나머지 동안 사그라든다. */
  private showFlash(): void {
    const k = this.flashSpan > 0 ? Math.min(1, (2 * this.flashLeft) / this.flashSpan) : 0;
    this.glow.visible = k > 0;
    this.glow.material.opacity = FLASH_PEAK * k;
  }

  private apply(): void {
    const clip = this.sheet.clips[this.current];
    const frame = frameAt(clip, this.time);
    // 프레임이 바뀔 때만 텍스처 좌표를 다시 쓴다.
    if (frame === this.shownFrame) return;
    this.shownFrame = frame;
    const texture = this.textures[this.current];
    // 그림이 원래 보는 쪽과 지금 봐야 하는 쪽이 다를 때만 뒤집는다. 반전은 텍스처 좌표를 거꾸로 읽어서 처리한다.
    const mirrored = clip.faces !== 'center' && this.left !== (clip.faces === 'left');
    texture.repeat.set((mirrored ? -1 : 1) / clip.frames, 1);
    texture.offset.set((frame + (mirrored ? 1 : 0)) / clip.frames, 0);
    const height = this.cellHeight * clip.scale;
    this.mesh.scale.set(this.cellWidth * clip.scale * (clip.cellAspect ?? 1), height, 1);
    // 평면은 기본 발 여백에 맞춰 올려 두었으므로, 여백이 다른 그림은 그 차이만큼 내려 발을 같은 자리에 둔다.
    this.mesh.position.y = ((FOOT_MARGIN - (clip.footMargin ?? FOOT_MARGIN)) / CELL) * height;
  }
}
