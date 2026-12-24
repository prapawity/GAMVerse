import * as THREE from "three";

const BYTES_PER_PX = 4;

/** A texture with one painted picture per layer, all of the same size. Pictures are 0xRRGGBB pixels; -1 is see-through. */
export class PaintedLayers {
  readonly texture: THREE.DataArrayTexture;
  private data: Uint8Array<ArrayBuffer>;
  private readonly known = new Map<string, number>();
  private readonly layerBytes: number;
  private depth: number;

  constructor(readonly width: number, readonly height: number, firstLayers: number, repeatAcross: boolean) {
    this.layerBytes = width * height * BYTES_PER_PX;
    this.depth = Math.max(1, firstLayers);
    this.data = new Uint8Array(this.layerBytes * this.depth);
    this.texture = new THREE.DataArrayTexture(this.data, width, height, this.depth);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.magFilter = THREE.NearestFilter;
    if (repeatAcross) {
      this.texture.wrapS = THREE.RepeatWrapping;
      this.texture.minFilter = THREE.NearestMipmapLinearFilter;
      this.texture.generateMipmaps = true;
    } else {
      this.texture.minFilter = THREE.NearestFilter;
      this.texture.generateMipmaps = false;
    }
    this.texture.needsUpdate = true;
  }

  /** The layer with this picture, painted the first time it is asked for. */
  layer(key: string, paint: () => ArrayLike<number>): number {
    const known = this.known.get(key);
    if (known !== undefined) return known;
    const layer = this.known.size;
    if (layer >= this.depth) this.grow();
    this.known.set(key, layer);
    this.write(layer, paint());
    return layer;
  }

  /** Replaces the picture in a layer. */
  write(layer: number, pixels: ArrayLike<number>): void {
    let at = layer * this.layerBytes;
    for (let i = 0; i < pixels.length; i += 1) {
      const colour = pixels[i]!;
      this.data[at++] = colour >> 16; this.data[at++] = colour >> 8; this.data[at++] = colour; this.data[at++] = colour < 0 ? 0 : 255;
    }
    this.texture.addLayerUpdate(layer);
    this.texture.needsUpdate = true;
  }

  private grow(): void {
    const larger = new Uint8Array(this.data.length * 2);
    larger.set(this.data);
    this.data = larger;
    this.depth *= 2;
    // The copy on the graphics card has a fixed size: drop it, and the next draw uploads the larger one.
    this.texture.dispose();
    // Three uploads only the layers named here, so the earlier pictures have to be named again.
    for (let layer = 0; layer < this.known.size; layer += 1) this.texture.addLayerUpdate(layer);
    this.texture.image = { data: larger, width: this.width, height: this.height, depth: this.depth };
    this.texture.needsUpdate = true;
  }

  dispose(): void { this.texture.dispose(); }
}
