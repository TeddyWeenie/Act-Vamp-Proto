import { LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import { FX_SHEET_LAYOUT, FX_SHEETS, type FxSheetName } from '../../data/effects';

/** 한 장의 효과 그림을 칸마다 나눈 것. 칸마다 같은 그림을 다른 자리로 비추는 텍스처 하나씩이다. */
export class FxSheet {
  constructor(readonly frames: readonly Texture[]) {}

  get length(): number {
    return this.frames.length;
  }

  /** 0~1 진행도에 맞는 칸. */
  at(progress: number): Texture {
    const i = Math.min(this.frames.length - 1, Math.max(0, Math.floor(progress * this.frames.length)));
    return this.frames[i]!;
  }

  /** 되풀이 재생할 때의 칸. */
  loop(step: number): Texture {
    const n = this.frames.length;
    return this.frames[((step % n) + n) % n]!;
  }
}

/**
 * 효과 그림 전부를 한 번에 내려받아 칸으로 나눠 둔다. 칸 텍스처는 같은 그림을 함께 써서
 * 그래픽 메모리는 그림 한 장 몫만 든다. 효과가 생길 때마다 새 텍스처를 만들지 않는다.
 */
export class FxSheets {
  private constructor(private readonly sheets: ReadonlyMap<FxSheetName, FxSheet>) {}

  static async load(loader = new TextureLoader()): Promise<FxSheets> {
    const entries = await Promise.all(
      (Object.keys(FX_SHEETS) as FxSheetName[]).map(async (name) => {
        const texture = await loader.loadAsync(FX_SHEETS[name]);
        return [name, FxSheets.slice(texture)] as const;
      }),
    );
    return new FxSheets(new Map(entries));
  }

  get(name: FxSheetName): FxSheet {
    return this.sheets.get(name)!;
  }

  private static slice(texture: Texture): FxSheet {
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    const { columns, rows, frames } = FX_SHEET_LAYOUT;
    const cells: Texture[] = [];
    for (let i = 0; i < frames; i++) {
      const cell = i === 0 ? texture : texture.clone();
      cell.repeat.set(1 / columns, 1 / rows);
      // 텍스처의 v는 아래에서 위로 간다. 첫 줄(위)이 v 0.5~1이다.
      cell.offset.set((i % columns) / columns, 1 - (Math.floor(i / columns) + 1) / rows);
      cells.push(cell);
    }
    return new FxSheet(cells);
  }
}
