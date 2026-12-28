import { restingScale, type ArtScale } from "./map2dPixels";
import { clampMap2dScale } from "./map2dProjection";

const REST_AFTER_MS = 180, GLIDE_MS = 160;

/**
 * Shortly after the last change of the zoom it glides to where the art is sharp, and rests there. The owner of the zoom
 * keeps what was shown, so that every other value it asks for is a movement of the hand.
 */
export class Map2dZoomRest {
  private dpr = 0;
  private shown = 0;
  /** Where it rests or glides to, and where that glide began. */
  private place = 0;
  private from = 0;
  /** Where the hand has zoomed to since it left `place`. Movements too small for a step add up here. */
  private wanted = 0;
  private changedAtMs = 0;

  /** The zoom to show for the one that was asked for, and whether it has come to rest. */
  show({ pxPerM, dpr, minPxPerM = 0 }: ArtScale & { minPxPerM?: number }, nowMs: number, reduceMotion: boolean): { pxPerM: number; resting: boolean } {
    // The first picture, and the first one on another screen, is sharp at once.
    if (dpr !== this.dpr) {
      this.dpr = dpr;
      this.shown = this.place = this.wanted = pxPerM = clampMap2dScale(restingScale({ pxPerM, dpr }), dpr, minPxPerM);
      this.changedAtMs = Number.NEGATIVE_INFINITY;
    }
    if (pxPerM !== this.shown) {
      this.wanted = clampMap2dScale(pxPerM * (this.wanted / this.shown), dpr, minPxPerM);
      this.shown = this.from = pxPerM;
      this.changedAtMs = nowMs;
    }
    const waitedMs = nowMs - this.changedAtMs - REST_AFTER_MS;
    if (waitedMs < 0) return { pxPerM, resting: false };
    const place = clampMap2dScale(restingScale({ pxPerM: this.wanted, dpr }, this.place), dpr, minPxPerM), way = reduceMotion ? 1 : Math.min(1, waitedMs / GLIDE_MS);
    if (place !== this.place) this.place = this.wanted = place;
    this.shown = way < 1 ? this.from * (place / this.from) ** (way * (2 - way)) : place;
    return { pxPerM: this.shown, resting: way === 1 };
  }
}
