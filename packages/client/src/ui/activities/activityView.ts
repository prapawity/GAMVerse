import {
  ACTIVITY_INTERACT_RADIUS_M,
  ACTIVITY_RACE_START_Z_M,
  insideBasketballCourt,
  insideTennisCourt,
  insideBadmintonCourt,
  insidePingpongCourt,
  insideGolfCourse,
  insideFootballPitch,
  insideKartTrack,
  activityKind,
  activityLocalPosition,
  type RoomLayoutProp,
} from "@gammyverse/shared";

const activityBounds = {
  kart: insideKartTrack,
  football: insideFootballPitch,
  golf: insideGolfCourse,
  basketball: insideBasketballCourt,
  tennis: insideTennisCourt,
  badminton: insideBadmintonCourt,
  pingpong: insidePingpongCourt,
  chess: null,
  race: null,
};

export function nearestActivity(
  props: readonly RoomLayoutProp[],
  player: { x: number; z: number } | undefined,
): RoomLayoutProp | null {
  if (!player) return null;
  let nearest: RoomLayoutProp | null = null,
    distance = ACTIVITY_INTERACT_RADIUS_M;
  for (const prop of props) {
    const kind = activityKind(prop.asset);
    if (!kind) continue;
    const local = activityLocalPosition(player, prop);
    const court = activityBounds[kind];
    const next = court
        ? court(local, 2)
          ? 0
          : Infinity
        : Math.hypot(local.x, local.z - (kind === "race" ? ACTIVITY_RACE_START_Z_M : 0));
    if (next <= distance) {
      distance = next;
      nearest = prop;
    }
  }
  return nearest;
}
