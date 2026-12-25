import { GROUND_SHADOW, type FigureSprite } from "@gammyverse/shared";
import { blit, paintCanvas, withinBudget, type Picture } from "./spriteCanvas";

type FigurePicture = { body: Picture; shadow: Picture };
export type FigureDrawing = { /** The point between the feet on screen, in CSS pixels. */ x: number; y: number; pxPerM: number; /** false: on a seat or in a vehicle nobody throws a shadow on the floor. */ shadow?: boolean };

const SHADOW_PIXEL = ((Math.round(GROUND_SHADOW.alpha * 255) << 24) | GROUND_SHADOW.colour) >>> 0;
const painted = (sprite: FigureSprite): FigurePicture => ({
  body: { canvas: paintCanvas(sprite.width, sprite.height, (i) => sprite.pixels[i]!), originX: sprite.footX, originY: sprite.footY },
  shadow: { canvas: paintCanvas(sprite.shadowWidth, sprite.shadowHeight, (i) => (sprite.shadow[i] ? SHADOW_PIXEL : 0)), originX: sprite.shadowX, originY: sprite.shadowZ },
});

/** Painted pictures of moving figures. The least recently shown ones go first. */
export class FigurePictures {
  private readonly pictures = new Map<string, FigurePicture>();
  /** The last picture of each group: it stands in while a new one waits for its turn to be painted. */
  private readonly lastShown = new Map<string, FigurePicture>();
  constructor(private readonly most: number) {}

  /**
   * Draws the picture `group|moment`, painting it first when it is new and this frame still has time.
   * @returns false when there is nothing to show yet; the frame then asks to be drawn again
   */
  draw(ctx: CanvasRenderingContext2D, group: string, moment: string, paint: () => FigureSprite, { x, y, pxPerM, shadow = true }: FigureDrawing): boolean {
    const picture = this.find(group, `${group}|${moment}`, paint);
    if (!picture) return false;
    if (shadow) blit(ctx, picture.shadow, x, y, pxPerM);
    blit(ctx, picture.body, x, y, pxPerM);
    return true;
  }
  private find(group: string, key: string, paint: () => FigureSprite): FigurePicture | undefined {
    let found = this.pictures.get(key);
    if (found) this.pictures.delete(key);
    else found = withinBudget(() => painted(paint()));
    if (!found) return this.lastShown.get(group);
    this.pictures.set(key, found);
    this.lastShown.set(group, found);
    if (this.pictures.size > this.most) this.pictures.delete(this.pictures.keys().next().value!);
    return found;
  }
}
