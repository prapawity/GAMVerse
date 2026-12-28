import { assembled, facingOf, figureSprite, personMoment, placeJoints } from "@gammyverse/shared";
import { HORSE_ART_SCALE, HORSE_RIDER_ROOT_M, HORSE_SKELETON, horseParts } from "../mounts/horseFigure";
import { horseBounceM, horsePose, horseRiderMoment } from "../mounts/horseGait";
import { personActivity } from "../people/personActivity";
import { FigurePictures } from "./figurePictures";
import { drawPerson } from "./personSprites";
import { drawMap2dAvatar, isUploadedCharacter } from "./map2dAvatarDrawing";
import type { AvatarPortraits } from "./avatarPortraits";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
const HORSE_FRAMES_PER_CYCLE = 8, HORSE_PICTURE_LIMIT = 64, MS_PER_S = 1000, FULL_RAD = Math.PI * 2;
const pictures = new FigurePictures(HORSE_PICTURE_LIMIT);
/** A mounted rider and horse share the same position, facing and distance-driven stride in both renderers. */
export function drawHorseRider(ctx: CanvasRenderingContext2D, p: Map2dProjection, player: Map2dPlayer, portraits?: AvatarPortraits, nowMs?: number): void {
  const moving = nowMs !== undefined, traveledPhase = (player.visual?.stridePhaseRad ?? 0) / FULL_RAD, phase = moving ? traveledPhase : 0;
  const riderElevationM = (player.renderElevationM ?? HORSE_RIDER_ROOT_M) - horseBounceM(traveledPhase) + horseBounceM(phase, moving);
  const frame = Math.floor(phase * HORSE_FRAMES_PER_CYCLE) % HORSE_FRAMES_PER_CYCLE, sampled = frame / HORSE_FRAMES_PER_CYCLE;
  const base = worldToScreen(p, player, (player.renderElevationM ?? HORSE_RIDER_ROOT_M) - HORSE_RIDER_ROOT_M - horseBounceM(traveledPhase));
  const facing = facingOf(player.rotation), pose = horsePose(sampled, moving);
  pictures.draw(ctx, "original-chestnut-horse", facing, `${moving ? "run" : "rest"}-${frame}`, () => figureSprite(assembled(horseParts(), placeJoints(HORSE_SKELETON, name => pose[name])), facing), { ...base, pxPerM: p.pxPerM * HORSE_ART_SCALE, dpr: p.dpr });
  if (isUploadedCharacter(player.characterId)) {
    drawMap2dAvatar(ctx, p, { ...player, renderElevationM: riderElevationM, visual: { motion: "seated", stridePhaseRad: 0 } }, portraits, undefined, nowMs);
    return;
  }
  const screen = worldToScreen(p, player, riderElevationM), moment = personMoment(personActivity({ moving: false, lying: false, dancing: false, stride: 0, seated: true, talking: player.talking, gesture: player.gesture, thing: player.thing, handRaised: player.handRaised }), nowMs === undefined ? 0 : nowMs / MS_PER_S);
  drawPerson(ctx, player.characterId ?? player.username, horseRiderMoment(moment, sampled), { ...screen, rotationRad: player.rotation, pxPerM: p.pxPerM, dpr: p.dpr, shadow: false });
}
