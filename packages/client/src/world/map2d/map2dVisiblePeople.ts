import { AVATAR_SCREEN_HEIGHT_M } from "./avatarSpriteGeometry";
import { worldToScreen, type Map2dPoint, type Map2dProjection } from "./map2dProjection";

/** Room around the screen for what reaches past somebody's feet: shoulders, shadow, pet and name. */
const MARGIN_M = 2, MARGIN_PX = 96;

/** Whether anything of a person can be seen. The one rule for who is drawn, painted and animated, at every zoom. */
export function personOnScreen(p: Map2dProjection, person: Map2dPoint & { renderElevationM?: number }): boolean {
  const { x, y } = worldToScreen(p, person, person.renderElevationM), marginPx = Math.max(MARGIN_PX, MARGIN_M * p.pxPerM);
  return x > -marginPx && x < p.widthPx + marginPx && y > -marginPx && y < p.heightPx + marginPx + AVATAR_SCREEN_HEIGHT_M * p.pxPerM;
}
