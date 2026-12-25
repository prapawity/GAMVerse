/** Side of one square texture layer, in pixels. */
export const ART_LAYER_PX = 1024;
/** A shelf may be this much taller than the picture put on it before a new shelf is opened. */
const SHELF_SLACK = 1.35;

export type PackedPlace = { x: number; y: number; layer: number };
type Shelf = { layer: number; y: number; height: number; used: number };

/** Finds room for the small face pictures of all models on square layers. Places never move once given out. */
export class FacePacker {
  private readonly shelves: Shelf[] = [];
  private layer = 0;
  private nextY = 0;

  constructor(private readonly sidePx = ART_LAYER_PX) {}

  get layers(): number { return this.layer + 1; }

  place(width: number, height: number): PackedPlace {
    if (width > this.sidePx || height > this.sidePx) throw new Error(`A ${width} × ${height} face does not fit a texture layer`);
    let best: Shelf | null = null;
    for (const shelf of this.shelves) {
      if (shelf.height < height || shelf.height > Math.max(height * SHELF_SLACK, height + 1) || shelf.used + width > this.sidePx) continue;
      if (!best || shelf.height < best.height) best = shelf;
    }
    if (!best) {
      if (this.nextY + height > this.sidePx) { this.layer += 1; this.nextY = 0; }
      best = { layer: this.layer, y: this.nextY, height, used: 0 };
      this.nextY += height;
      this.shelves.push(best);
    }
    const place = { x: best.used, y: best.y, layer: best.layer };
    best.used += width;
    if (best.used === this.sidePx) this.shelves.splice(this.shelves.indexOf(best), 1);
    return place;
  }
}
