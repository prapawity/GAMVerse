import * as THREE from "three";
import { LayeredPixels } from "../../assets/voxelArt/layeredPixels";

/** One painted picture per layer, all of the same size. */
export class PaintedLayers {
  private readonly pictures: LayeredPixels;
  private readonly known = new Map<string, number>();

  constructor(readonly width: number, readonly height: number, firstLayers: number, repeatAcross: boolean) {
    this.pictures = new LayeredPixels(width, height, firstLayers);
    if (!repeatAcross) return;
    this.texture.wrapS = THREE.RepeatWrapping;
    this.texture.minFilter = THREE.NearestMipmapLinearFilter;
    this.texture.generateMipmaps = true;
  }
  get texture() { return this.pictures.texture; }

  /** The layer with this picture, painted the first time it is asked for. */
  layer(key: string, paint: () => ArrayLike<number>): number {
    const known = this.known.get(key);
    if (known !== undefined) return known;
    const layer = this.known.size;
    this.known.set(key, layer);
    this.write(layer, paint());
    return layer;
  }

  /** Replaces the picture in a layer. */
  write(layer: number, pixels: ArrayLike<number>): void { this.pictures.write(layer, 0, 0, this.width, this.height, pixels); }

  /** The same for a picture that already has four bytes per pixel. */
  writeLayer(layer: number, picture: Uint8ClampedArray): void { this.pictures.writeLayer(layer, picture); }

  dispose(): void { this.pictures.dispose(); }
}
