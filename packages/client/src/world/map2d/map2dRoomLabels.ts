import type { RoomLayoutZone } from "@gammyverse/shared";
import { onLevelOf, worldToScreen, type Map2dProjection } from "./map2dProjection";
import { abbreviateRoomName } from "../roomLabel";
import { ROOM_SIGN } from "../roomSign";

const ROOM_LABEL_FONT_PX = 16;
const ROOM_LABEL_HORIZONTAL_PADDING_PX = 10;
const ROOM_LABEL_VERTICAL_PADDING_PX = 6;
const ROOM_LABEL_ZONE_INSET_PX = 2;
const ROOM_LABEL_HEIGHT_PX = ROOM_LABEL_FONT_PX + ROOM_LABEL_VERTICAL_PADDING_PX * 2;
const ROOM_LABEL_FRAME_PX = 2;
const ROOM_LABEL_FONT = `600 ${ROOM_LABEL_FONT_PX}px "IBM Plex Sans Thai Looped", "IBM Plex Sans", system-ui, sans-serif`;
/** Room labels appear only once the map is zoomed in past the default view, so the overview stays clean like Gather's. */
export const ROOM_LABEL_MIN_SCALE_PX_PER_M = 38;
/** On painted maps the full room name stands on the far wall at every zoom, as long as it fits the room. */
export function drawMap2dRoomLabels(ctx: CanvasRenderingContext2D, p: Map2dProjection, zones: readonly RoomLayoutZone[], painted = false): void {
  if (!painted && p.pxPerM < ROOM_LABEL_MIN_SCALE_PX_PER_M) return;
  ctx.save();
  ctx.font = ROOM_LABEL_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const zone of zones) {
    // Private desk zones display their current owner, while public room labels
    // continue using the compact map abbreviation.
    const label = zone.kind === "private" && zone.ownerUsername?.trim()
      ? zone.ownerUsername.trim()
      : painted ? zone.name.trim() : abbreviateRoomName(zone.name);
    const point = worldToScreen(onLevelOf(p, zone), zone);
    const widthPx = ctx.measureText(label).width + ROOM_LABEL_HORIZONTAL_PADDING_PX * 2;
    if (painted && (!label || widthPx > zone.width * p.pxPerM)) continue;
    const left = Math.round(point.x - widthPx / 2), top = Math.round(point.y - zone.depth * p.pxPerM / 2 + ROOM_LABEL_ZONE_INSET_PX), width = Math.round(widthPx);
    ctx.fillStyle = ROOM_SIGN.frame;
    ctx.fillRect(left, top, width, ROOM_LABEL_HEIGHT_PX);
    ctx.fillStyle = ROOM_SIGN.board;
    ctx.fillRect(left + ROOM_LABEL_FRAME_PX, top + ROOM_LABEL_FRAME_PX, width - ROOM_LABEL_FRAME_PX * 2, ROOM_LABEL_HEIGHT_PX - ROOM_LABEL_FRAME_PX * 2);
    ctx.fillStyle = ROOM_SIGN.words;
    ctx.fillText(label, left + width / 2, top + ROOM_LABEL_HEIGHT_PX / 2 + 1);
  }
  ctx.restore();
}
