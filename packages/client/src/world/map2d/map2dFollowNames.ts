import { playerName } from "../../identity/playerName";
import { fitName } from "../people/nameLayout";
import { NAME_TAG } from "../people/personTag";
import { worldLabels } from "../worldLabels";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { map2dTagSizes, MAP2D_MAX_NAME_WIDTH_PX } from "./map2dFigureRoom";
import { paperFont } from "./map2dPaper";

type MeasuredPerson = Map2dPlayer & { nameWidthPx?: number };

/** Both the camera and the painter use the same font, padding and truncation. */
export function measureMap2dName(ctx: CanvasRenderingContext2D, person: Map2dPlayer, own: boolean, lettersScale: number, widthPx: number, badgeWidthPx: number) {
  const extraPx = NAME_TAG.paddingPx * 2 + badgeWidthPx;
  const roomPx = Math.max(0, Math.min(MAP2D_MAX_NAME_WIDTH_PX * lettersScale, widthPx - extraPx));
  const text = fitName(playerName(person, own ? worldLabels().you : null), roomPx, (name) => ctx.measureText(name).width);
  return { text, widthPx: ctx.measureText(text).width + extraPx };
}

/** Uses the renderer's font and name fitting, so short names leave room for a colleague even at 150 % letters. */
export function measureMap2dNames(ctx: CanvasRenderingContext2D | null, local: Map2dPlayer, others: readonly Map2dPlayer[], lettersScale: number, widthPx: number): { local: MeasuredPerson; others: readonly MeasuredPerson[] } {
  if (!ctx) return { local, others };
  const { fontPx, badgePx } = map2dTagSizes(lettersScale);
  ctx.save();
  ctx.font = paperFont(fontPx);
  const measure = (person: Map2dPlayer, own: boolean) => {
    // Reserve the speaking badge even in silence so the camera stays still when a speaker changes.
    const { widthPx: nameWidthPx } = measureMap2dName(ctx, person, own, lettersScale, widthPx, badgePx);
    return { ...person, nameWidthPx };
  };
  const result = { local: measure(local, true), others: others.map((person) => measure(person, false)) };
  ctx.restore();
  return result;
}
