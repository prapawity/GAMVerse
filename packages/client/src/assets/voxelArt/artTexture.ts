import type { WebGLRenderer } from "three";
import { ART_LAYER_PX, FacePacker, type PackedPlace } from "./facePacker";
import { LayeredPixels } from "./layeredPixels";

const FIRST_LAYERS = 2;

/** A layered texture with painted faces. All furniture shares one, so it also shares one material; a figure has a small one. */
export class ArtTexture {
  private readonly pictures: LayeredPixels;
  private readonly packer: FacePacker;

  constructor(sidePx = ART_LAYER_PX, firstLayers = FIRST_LAYERS) {
    this.pictures = new LayeredPixels(sidePx, sidePx, firstLayers);
    this.packer = new FacePacker(sidePx);
  }
  get texture() { return this.pictures.texture; }

  /**
   * Gives a new renderer all pictures. Three uploads only the layers written since the last upload to any renderer, so
   * without this a second scene draws the models it shares with the first one in black.
   */
  uploadAllTo(renderer: Pick<WebGLRenderer, "initTexture">): void {
    this.texture.clearLayerUpdates();
    renderer.initTexture(this.texture);
  }

  /** Stores one picture (0xRRGGBB per pixel, row 0 first) and returns where it lies. */
  add(width: number, height: number, pixels: Uint32Array): PackedPlace {
    const place = this.packer.place(width, height);
    this.pictures.write(place.layer, place.x, place.y, width, height, pixels);
    return place;
  }
}
