import { measureMap2dName } from "./map2dFollowNames";
import { NAME_TAG, nameScale, PERSON_TAG, personBadge, standsAlone, type PersonBadge } from "../people/personTag";
import { map2dNamePillTopPx } from "./avatarPortraitGeometry";
import { map2dNameReachM as reachM, map2dTagSizes as tagSizes, MAP2D_NAME_CLEARANCE_PX as CLEARANCE_PX } from "./map2dFigureRoom";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { layoutNames, type NameCandidate, type NamePlacement, type NameRect } from "../people/nameLayout";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
import { drawPaper, paperFont } from "./map2dPaper";

const BODY_WIDTH_M = 0.8, MIN_BODY_WIDTH_PX = 12, BELOW_FEET_PX = 12;

export type Map2dNameTag = NamePlacement & { scale: number; badge: PersonBadge | null; local: boolean };

type People = ReadonlyMap<string, Map2dPlayer>;
const speaks = (player: Map2dPlayer, speaking: ReadonlySet<string>) => speaking.has(player.username.toLocaleLowerCase());

/** Chooses which names are shown and where, so that no name covers a person, another name or something in `taken`. */
export function placeMap2dNameTags(ctx: CanvasRenderingContext2D, p: Map2dProjection, players: People, localId: string | null, speaking: ReadonlySet<string>, hidden: ReadonlySet<string>, taken: readonly NameRect[] = [], scale: number = nameScale()): Map2dNameTag[] {
  const { fontPx, heightPx: tagPx, badgePx } = tagSizes(scale);
  const candidates: NameCandidate[] = [], bodies: NameRect[] = [...taken], badges = new Map<string, PersonBadge | null>();
  const widthPx = Math.max(MIN_BODY_WIDTH_PX, BODY_WIDTH_M * p.pxPerM);
  ctx.save();
  ctx.font = paperFont(fontPx);
  for (const [sessionId, player] of players) {
    const { x, y } = worldToScreen(p, player, player.renderElevationM), heightPx = reachM(player) * p.pxPerM;
    bodies.push({ leftPx: x - widthPx / 2 - CLEARANCE_PX, topPx: y - heightPx - CLEARANCE_PX, widthPx: widthPx + CLEARANCE_PX * 2, heightPx: heightPx + BELOW_FEET_PX });
    if (hidden.has(sessionId)) continue;
    const local = sessionId === localId, talks = speaks(player, speaking), badge = personBadge({ status: player.status, speaking: talks, handRaised: player.handRaised });
    const { text, widthPx: nameWidthPx } = measureMap2dName(ctx, player, local, scale, p.widthPx, badge ? badgePx : 0);
    badges.set(sessionId, badge);
    candidates.push({ sessionId, text, xPx: x, topPx: map2dNamePillTopPx(y, heightPx, fontPx) - CLEARANCE_PX, heightPx: tagPx,
      widthPx: nameWidthPx, local, speaking: talks, handRaised: Boolean(player.handRaised) });
  }
  ctx.restore();
  return layoutNames(candidates, p, bodies).map((place) => ({ ...place, scale, badge: badges.get(place.sessionId) ?? null, local: place.sessionId === localId }));
}

export function drawMap2dNameTags(ctx: CanvasRenderingContext2D, tags: readonly Map2dNameTag[]): void {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const { leftPx, topPx, widthPx, heightPx, text, badge, local, scale } of tags) {
    const left = Math.round(leftPx), top = Math.round(topPx), width = Math.round(widthPx), sizes = tagSizes(scale), badgeWidth = badge ? sizes.badgePx : 0, look = local ? PERSON_TAG.own : PERSON_TAG.others;
    drawPaper(ctx, { leftPx: left, topPx: top, widthPx: width, heightPx }, look.paper, look.frame, PERSON_TAG.radiusPx);
    if (badge) drawBadge(ctx, badge, left + NAME_TAG.frameWidthPx, top + NAME_TAG.frameWidthPx, sizes);
    ctx.font = paperFont(sizes.fontPx);
    ctx.fillStyle = look.ink;
    ctx.fillText(text, left + badgeWidth + (width - badgeWidth) / 2, top + heightPx / 2 + 1);
  }
  ctx.restore();
}

function drawBadge(ctx: CanvasRenderingContext2D, { icon, colour }: PersonBadge, left: number, top: number, { badgePx, badgeFontPx }: ReturnType<typeof tagSizes>): void {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(left, top, badgePx, badgePx, PERSON_TAG.radiusPx - NAME_TAG.frameWidthPx);
  ctx.fill();
  ctx.font = `700 ${badgeFontPx}px system-ui, sans-serif`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(icon, left + badgePx / 2, top + badgePx / 2 + 1);
}

/** For people whose name found no place: only the badge, at their feet. */
export function drawMap2dLooseBadge(ctx: CanvasRenderingContext2D, p: Map2dProjection, player: Map2dPlayer, speaking: ReadonlySet<string>): void {
  const badge = personBadge({ status: player.status, speaking: speaks(player, speaking), handRaised: player.handRaised });
  if (!badge || !standsAlone(badge)) return;
  const sizes = tagSizes(nameScale());
  const { x, y } = worldToScreen(p, player, player.renderElevationM);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  drawBadge(ctx, badge, Math.round(x - sizes.badgePx / 2), Math.round(y), sizes);
  ctx.restore();
}
