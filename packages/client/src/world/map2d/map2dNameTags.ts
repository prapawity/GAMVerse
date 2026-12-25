import { ART_VOXELS_PER_M, carriedTopPx, facingOf, isHandThingId } from "@gammyverse/shared";
import { playerName } from "../../identity/playerName";
import { NAME_TAG, personBadge, type PersonBadge } from "../people/personTag";
import { map2dNamePillTopPx, NAME_PILL_HEIGHT_PADDING_PX } from "./avatarPortraitGeometry";
import { AVATAR_SCREEN_HEIGHT_M } from "./avatarSpriteGeometry";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { fitName, layoutNames, type NameCandidate, type NamePlacement, type NameRect } from "../people/nameLayout";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

const FONT = `600 ${NAME_TAG.fontPx}px "IBM Plex Sans Thai Looped", "IBM Plex Sans", system-ui, sans-serif`;
const HEIGHT_PX = NAME_TAG.fontPx + NAME_PILL_HEIGHT_PADDING_PX;
const MAX_TEXT_WIDTH_PX = 180;
/** A square with the badge at the left end of the tag. */
const BADGE_PX = HEIGHT_PX - NAME_TAG.frameWidthPx * 2, BADGE_FONT = `700 13px system-ui, sans-serif`;
const BODY_WIDTH_M = 0.8, MIN_BODY_WIDTH_PX = 12, CLEARANCE_PX = 4, BELOW_FEET_PX = 12;

export type Map2dNameTag = NamePlacement & { badge: PersonBadge | null; local: boolean };

type People = ReadonlyMap<string, Map2dPlayer>;
const speaks = (player: Map2dPlayer, speaking: ReadonlySet<string>) => speaking.has(player.username.toLocaleLowerCase());

/** A name stands above what somebody holds up: a sign must be read, and an open umbrella seen. */
const reachM = ({ thing, rotation }: Map2dPlayer) => Math.max(AVATAR_SCREEN_HEIGHT_M, isHandThingId(thing) ? carriedTopPx(thing, facingOf(rotation)) / ART_VOXELS_PER_M : 0);

/** Chooses which names are shown and where, so that no name covers a person or another name. */
export function placeMap2dNameTags(ctx: CanvasRenderingContext2D, p: Map2dProjection, players: People, localId: string | null, speaking: ReadonlySet<string>, hidden: ReadonlySet<string>): Map2dNameTag[] {
  const candidates: NameCandidate[] = [], bodies: NameRect[] = [], badges = new Map<string, PersonBadge | null>();
  const widthPx = Math.max(MIN_BODY_WIDTH_PX, BODY_WIDTH_M * p.pxPerM);
  ctx.save();
  ctx.font = FONT;
  for (const [sessionId, player] of players) {
    const { x, y } = worldToScreen(p, player, player.renderElevationM), heightPx = reachM(player) * p.pxPerM;
    bodies.push({ leftPx: x - widthPx / 2 - CLEARANCE_PX, topPx: y - heightPx - CLEARANCE_PX, widthPx: widthPx + CLEARANCE_PX * 2, heightPx: heightPx + BELOW_FEET_PX });
    if (hidden.has(sessionId)) continue;
    const local = sessionId === localId, talks = speaks(player, speaking), badge = personBadge({ status: player.status, speaking: talks, handRaised: player.handRaised });
    const room = Math.max(0, Math.min(MAX_TEXT_WIDTH_PX, p.widthPx - NAME_TAG.paddingPx * 2 - (badge ? BADGE_PX : 0)));
    const text = fitName(playerName(player, local), room, (name) => ctx.measureText(name).width);
    badges.set(sessionId, badge);
    candidates.push({ sessionId, text, xPx: x, topPx: map2dNamePillTopPx(y, heightPx, NAME_TAG.fontPx) - CLEARANCE_PX, heightPx: HEIGHT_PX,
      widthPx: ctx.measureText(text).width + NAME_TAG.paddingPx * 2 + (badge ? BADGE_PX : 0), local, speaking: talks, handRaised: Boolean(player.handRaised) });
  }
  ctx.restore();
  return layoutNames(candidates, p, bodies).map((place) => ({ ...place, badge: badges.get(place.sessionId) ?? null, local: place.sessionId === localId }));
}

export function drawMap2dNameTags(ctx: CanvasRenderingContext2D, tags: readonly Map2dNameTag[]): void {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const { leftPx, topPx, widthPx, heightPx, text, badge, local } of tags) {
    const left = Math.round(leftPx), top = Math.round(topPx), width = Math.round(widthPx), badgeWidth = badge ? BADGE_PX : 0;
    ctx.fillStyle = local ? NAME_TAG.ownPaper : NAME_TAG.paper;
    ctx.beginPath();
    ctx.roundRect(left, top, width, heightPx, NAME_TAG.radiusPx);
    ctx.fill();
    if (badge) drawBadge(ctx, badge, left + NAME_TAG.frameWidthPx, top + NAME_TAG.frameWidthPx);
    ctx.strokeStyle = NAME_TAG.frame;
    ctx.lineWidth = NAME_TAG.frameWidthPx;
    ctx.beginPath();
    ctx.roundRect(left, top, width, heightPx, NAME_TAG.radiusPx);
    ctx.stroke();
    ctx.font = FONT;
    ctx.fillStyle = NAME_TAG.ink;
    ctx.fillText(text, left + badgeWidth + (width - badgeWidth) / 2, top + heightPx / 2 + 1);
  }
  ctx.restore();
}

function drawBadge(ctx: CanvasRenderingContext2D, { icon, colour }: PersonBadge, left: number, top: number): void {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(left, top, BADGE_PX, BADGE_PX, NAME_TAG.radiusPx - NAME_TAG.frameWidthPx);
  ctx.fill();
  ctx.font = BADGE_FONT;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(icon, left + BADGE_PX / 2, top + BADGE_PX / 2 + 1);
}

/** For people whose name found no place: only the badge, at their feet. */
export function drawMap2dLooseBadge(ctx: CanvasRenderingContext2D, p: Map2dProjection, player: Map2dPlayer, speaking: ReadonlySet<string>): void {
  const badge = personBadge({ status: player.status, speaking: speaks(player, speaking), handRaised: player.handRaised });
  if (!badge) return;
  const { x, y } = worldToScreen(p, player, player.renderElevationM);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  drawBadge(ctx, badge, Math.round(x - BADGE_PX / 2), Math.round(y));
  ctx.restore();
}
