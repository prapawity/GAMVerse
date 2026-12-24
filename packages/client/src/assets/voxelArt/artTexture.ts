import * as THREE from "three";
import { ART_LAYER_PX, FacePacker, type PackedPlace } from "./facePacker";

const BYTES_PER_PX = 4;
const LAYER_BYTES = ART_LAYER_PX * ART_LAYER_PX * BYTES_PER_PX;
const FIRST_LAYERS = 2;

/** One layered texture with the painted faces of every model in use, so all furniture shares one material. */
export class ArtTexture {
  readonly texture: THREE.DataArrayTexture;
  private data = new Uint8Array(LAYER_BYTES * FIRST_LAYERS);
  private depth = FIRST_LAYERS;
  private readonly packer = new FacePacker();

  constructor() {
    this.texture = new THREE.DataArrayTexture(this.data, ART_LAYER_PX, ART_LAYER_PX, FIRST_LAYERS);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = this.texture.magFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.needsUpdate = true;
  }

  /** Stores one picture (0xRRGGBB per pixel, row 0 first) and returns where it lies. */
  add(width: number, height: number, pixels: Uint32Array): PackedPlace {
    const place = this.packer.place(width, height);
    if (this.packer.layers > this.depth) this.grow();
    for (let row = 0; row < height; row += 1) {
      let at = place.layer * LAYER_BYTES + ((place.y + row) * ART_LAYER_PX + place.x) * BYTES_PER_PX;
      for (let i = 0; i < width; i += 1) {
        const colour = pixels[row * width + i]!;
        this.data[at++] = colour >> 16; this.data[at++] = colour >> 8; this.data[at++] = colour; this.data[at++] = 255;
      }
    }
    this.texture.addLayerUpdate(place.layer);
    this.texture.needsUpdate = true;
    return place;
  }

  private grow(): void {
    const larger = new Uint8Array(LAYER_BYTES * this.depth * 2);
    larger.set(this.data);
    this.data = larger;
    this.depth *= 2;
    // The GPU copy has a fixed size: drop it, and the next draw uploads the larger one.
    this.texture.dispose();
    this.texture.clearLayerUpdates();
    this.texture.image = { data: larger, width: ART_LAYER_PX, height: ART_LAYER_PX, depth: this.depth };
    this.texture.needsUpdate = true;
  }
}
