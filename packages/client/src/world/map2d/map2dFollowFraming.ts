import type { FreeBox } from "../controls/freeMiddle";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { map2dFigureRoom, type FigureRoom } from "./map2dFigureRoom";
import { measureMap2dNames } from "./map2dFollowNames";
import { frameMap2dPeople } from "./map2dPeopleSight";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

/** Leaves the existing follow glide alone whenever the own figure is already clear and there is no talk. */
export class Map2dFollowFraming {
  private pxPerM = 0;
  private lettersScale = 0;
  private rotation = 0;
  private thing: Map2dPlayer["thing"];
  private room: FigureRoom | null = null;

  frame(p: Map2dProjection, free: FreeBox, local: Map2dPlayer, players: ReadonlyMap<string, Map2dPlayer>,
    localId: string | null, focusIds: readonly string[] | undefined, lettersScale: number, context: () => CanvasRenderingContext2D | null): void {
    if (!this.room || this.pxPerM !== p.pxPerM || this.lettersScale !== lettersScale || this.rotation !== local.rotation || this.thing !== local.thing) {
      this.pxPerM = p.pxPerM; this.lettersScale = lettersScale; this.rotation = local.rotation; this.thing = local.thing;
      this.room = map2dFigureRoom(p.pxPerM, lettersScale, local);
    }
    const hasOthers = focusIds?.some((id) => id !== localId && players.has(id));
    const { x: xPx, y: yPx } = worldToScreen(p, local, local.renderElevationM);
    if (!hasOthers && xPx - this.room.side >= free.left && xPx + this.room.side <= free.right &&
      yPx - this.room.above >= free.top && yPx + this.room.below <= free.bottom) return;
    const others = (focusIds ?? []).filter((id) => id !== localId).flatMap((id) => {
      const person = players.get(id); return person ? [person] : [];
    });
    const measured = measureMap2dNames(context(), local, others, lettersScale, p.widthPx);
    frameMap2dPeople(p, free, measured.local, measured.others, lettersScale);
  }
}
