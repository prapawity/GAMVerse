import { GROUND_SHADOW, type Facing, type FigureSprite } from "@gammyverse/shared";
import type { ArtScale } from "./map2dPixels";
import { blit, paintCanvas, withinBudget, type Picture } from "./spriteCanvas";

type FigurePicture = { body: Picture; shadow: Picture };
export type FigureDrawing = ArtScale & { /** The point between the feet on screen, in CSS pixels. */ x: number; y: number; /** false: on a seat or in a vehicle nobody throws a shadow on the floor. */ shadow?: boolean };

const SHADOW_PIXEL = ((Math.round(GROUND_SHADOW.alpha * 255) << 24) | GROUND_SHADOW.colour) >>> 0;
const painted = (sprite: FigureSprite): FigurePicture => ({
  body: { canvas: paintCanvas(sprite.width, sprite.height, (i) => sprite.pixels[i]!), originX: sprite.footX, originY: sprite.footY },
  shadow: { canvas: paintCanvas(sprite.shadowWidth, sprite.shadowHeight, (i) => (sprite.shadow[i] ? SHADOW_PIXEL : 0)), originX: sprite.shadowX, originY: sprite.shadowZ },
});

/** Better somebody who looks the wrong way for a moment than nobody: the facings to try, as quarter turns from the right one. */
const STAND_IN_TURNS = [0, 1, 3, 2] as const;

/** Painted pictures of moving figures. The least recently shown ones go first. */
export class FigurePictures {
  private readonly pictures = new Map<string, FigurePicture>();
  /** The last picture of each figure and facing: it stands in while a new one waits for its turn to be painted. */
  private readonly lastShown = new Map<string, FigurePicture>();
  constructor(private readonly most: number) {}

  /**
   * Draws `figure` as it looks at `moment` from this side, painting it first when it is new and this frame still has time.
   * @returns false when there is nothing to show yet; the frame then asks to be drawn again
   */
  draw(ctx: CanvasRenderingContext2D, figure: string, facing: Facing, moment: string, paint: () => FigureSprite, place: FigureDrawing): boolean {
    const picture = this.find(figure, facing, moment, paint), { x, y, shadow = true } = place;
    if (!picture) return false;
    if (shadow) blit(ctx, picture.shadow, x, y, place);
    blit(ctx, picture.body, x, y, place);
    return true;
  }
  private find(figure: string, facing: Facing, moment: string, paint: () => FigureSprite): FigurePicture | undefined {
    const shownAs = (turn: number) => `${figure}|${(facing + turn) % 4}`, key = `${shownAs(0)}|${moment}`;
    let found = this.pictures.get(key);
    if (found) this.pictures.delete(key);
    else found = withinBudget("people", () => painted(paint()));
    if (!found) return STAND_IN_TURNS.map((turn) => this.lastShown.get(shownAs(turn))).find(Boolean);
    this.pictures.set(key, found);
    this.lastShown.set(shownAs(0), found);
    if (this.pictures.size > this.most) this.pictures.delete(this.pictures.keys().next().value!);
    return found;
  }
}
