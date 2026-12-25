import { restingScale, type ArtScale } from "./map2dPixels";

const REST_AFTER_MS = 180, GLIDE_MS = 160;

/** Shortly after the last change of the zoom it glides to where the art is sharp, and rests there. */
export class Map2dZoomRest {
  private asked: ArtScale | null = null;
  private restedAt: number | undefined;
  private changedAtMs = Number.NEGATIVE_INFINITY;

  /** The zoom to show for the one that was asked for. `settled` is true once, when it comes to rest at another one. */
  show(asked: ArtScale, nowMs: number, reduceMotion: boolean): { pxPerM: number; settled: boolean } {
    if (this.asked && (this.asked.pxPerM !== asked.pxPerM || this.asked.dpr !== asked.dpr)) this.changedAtMs = nowMs;
    this.asked = { pxPerM: asked.pxPerM, dpr: asked.dpr };
    const waitedMs = nowMs - this.changedAtMs - REST_AFTER_MS;
    if (waitedMs < 0) return { pxPerM: asked.pxPerM, settled: false };
    const rest = restingScale(asked, this.restedAt), way = reduceMotion ? 1 : Math.min(1, waitedMs / GLIDE_MS);
    if (way < 1) return { pxPerM: asked.pxPerM * (rest / asked.pxPerM) ** (way * (2 - way)), settled: false };
    this.restedAt = this.asked.pxPerM = rest;
    return { pxPerM: rest, settled: rest !== asked.pxPerM };
  }
}
