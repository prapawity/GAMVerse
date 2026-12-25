import * as THREE from "three";

const BYTES_PER_PX = 4;

/** An RGBA array texture kept in memory that gets more layers when it needs them. */
export class LayeredPixels {
  readonly texture: THREE.DataArrayTexture;
  private data: Uint8Array<ArrayBuffer>;
  private depth: number;
  private used = 0;

  constructor(readonly width: number, readonly height: number, firstLayers: number) {
    this.depth = Math.max(1, firstLayers);
    this.data = new Uint8Array(width * height * BYTES_PER_PX * this.depth);
    this.texture = new THREE.DataArrayTexture(this.data, width, height, this.depth);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = this.texture.magFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.needsUpdate = true;
  }

  /** Writes a picture with its corner at (x, y): 0xRRGGBB per pixel, row 0 first; a negative number is see-through. */
  write(layer: number, x: number, y: number, width: number, height: number, pixels: ArrayLike<number>): void {
    while (layer >= this.depth) this.grow();
    this.used = Math.max(this.used, layer + 1);
    const data = this.data;
    for (let row = 0; row < height; row += 1) {
      let at = ((layer * this.height + y + row) * this.width + x) * BYTES_PER_PX;
      for (let i = 0; i < width; i += 1) {
        const colour = pixels[row * width + i]!;
        data[at++] = colour >> 16; data[at++] = colour >> 8; data[at++] = colour; data[at++] = colour < 0 ? 0 : 255;
      }
    }
    this.texture.addLayerUpdate(layer);
    this.texture.needsUpdate = true;
  }

  /** Replaces a whole layer by a picture of four bytes per pixel. */
  writeLayer(layer: number, picture: Uint8ClampedArray): void {
    while (layer >= this.depth) this.grow();
    this.used = Math.max(this.used, layer + 1);
    this.data.set(picture, layer * this.width * this.height * BYTES_PER_PX);
    this.texture.addLayerUpdate(layer);
    this.texture.needsUpdate = true;
  }

  private grow(): void {
    const larger = new Uint8Array(this.data.length * 2);
    larger.set(this.data);
    this.data = larger;
    this.depth *= 2;
    // The copy on the graphics card has a fixed size: drop it, and the next draw makes a larger one. Three then uploads
    // only the layers named here, so the earlier pictures have to be named again.
    this.texture.dispose();
    this.texture.image = { data: larger, width: this.width, height: this.height, depth: this.depth };
    for (let layer = 0; layer < this.used; layer += 1) this.texture.addLayerUpdate(layer);
    this.texture.needsUpdate = true;
  }

  dispose(): void { this.texture.dispose(); }
}
