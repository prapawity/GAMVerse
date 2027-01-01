export type ActivityKind = "kart" | "race" | "chess" | "basketball" | "badminton" | "pingpong" | "golf" | "football" | "tennis";
export const ACTIVITY_INTERACT_RADIUS_M = 5;
export const ACTIVITY_RACE_START_Z_M = 9;
export const ACTIVITY_RACE_FINISH_Z_M = -9;
export const ACTIVITY_RACE_HALF_WIDTH_M = 3;
export const ACTIVITY_RACE_START_TOLERANCE_M = 2;
export const ACTIVITY_COUNTDOWN_MS = 3_000;
export const ACTIVITY_RACE_TIMEOUT_MS = 120_000;
export const BASKETBALL_GRAVITY_MPS2 = 6.2;
export const ACTIVITY_PROP_ID_MAX_CHARS = 160;
export const BASKETBALL_MIN_ELEVATION_RAD = 0.2;
export const BASKETBALL_MAX_ELEVATION_RAD = 1.5;
export type ActivityVector = { x: number; y: number; z: number };
export type ActivityCommand = {
  propId: string;
  action:
    | "drive"
    | "shoot"
    | "putt"
    | "join"
    | "leave"
    | "watch"
    | "start"
    | "reset"
    | "move"
    | "hit"
    | "smash"
    | "pickup"
    | "pass"
    | "steal"
    | "block"
    | "charge"
    | "release"
    | "cancel-charge";
  throttle?: number;
  steer?: number;
  drift?: boolean;
  power?: number;
  targetSessionId?: string;
  from?: string;
  to?: string;
  promotion?: "q" | "r" | "b" | "n";
  yawRad?: number;
  elevationRad?: number;
};
export type ActivitySnapshot = {
  propId: string;
  kind: ActivityKind;
  phase: "waiting" | "playing" | "finished";
  players: { sessionId: string; name: string; score: number; finishedMs?: number; team?: "blue" | "orange" }[];
  kart?: import("./kart.js").KartState;
  tennis?: import("./tennis.js").TennisState;
  football?: import("./football.js").FootballState;
  golf?: import("./golf.js").GolfState;
  pingpong?: import("./pingpong.js").PingpongState;
  badminton?: import("./badminton.js").BadmintonState;
  basketball?: import("./basketball.js").BasketballState;
  startedAtMs: number;
  winnerSessionId?: string;
  fen?: string;
  legalMoves?: { from: string; to: string }[];
  lastMove?: { from: string; to: string };

  message?: string;
};
export type ActivityState = { activities: ActivitySnapshot[]; serverTimeMs: number };
export function activityKind(asset: string): ActivityKind | undefined {
  return asset === "activity-race"
    ? "race"
    : asset === "activity-chess"
      ? "chess"
      : asset === "activity-basketball"
        ? "basketball"
        : asset === "activity-kart" ? "kart" : asset === "activity-tennis" ? "tennis" : asset === "activity-badminton" ? "badminton" : asset === "activity-pingpong" ? "pingpong" : asset === "activity-golf" ? "golf" : asset === "activity-football" ? "football" : undefined;
}
export function isValidActivityCommand(value: unknown): value is ActivityCommand {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if ("speedMps" in v) return false;
  if (typeof v.propId !== "string" || !v.propId.length || v.propId.length > ACTIVITY_PROP_ID_MAX_CHARS) return false;
  if (
    typeof v.action !== "string" ||
    ![
      "drive",
      "shoot",
      "putt",
      "join",
      "leave",
      "watch",
      "start",
      "reset",
      "move",
      "hit",
      "smash",
      "pickup",
      "pass",
      "steal",
      "block",
      "charge",
      "release",
      "cancel-charge",
    ].includes(v.action)
  )
    return false;
  if (
    v.targetSessionId !== undefined &&
    (typeof v.targetSessionId !== "string" ||
      !v.targetSessionId.length ||
      v.targetSessionId.length > ACTIVITY_PROP_ID_MAX_CHARS)
  )
    return false;
  for (const key of ["from", "to"])
    if (v[key] !== undefined && (typeof v[key] !== "string" || !/^[a-h][1-8]$/.test(v[key] as string))) return false;
  if (v.promotion !== undefined && (typeof v.promotion !== "string" || !["q", "r", "b", "n"].includes(v.promotion)))
    return false;
  for (const key of ["yawRad", "elevationRad"])
    if (v[key] !== undefined && (typeof v[key] !== "number" || !Number.isFinite(v[key]))) return false;
  if (v.power !== undefined && (typeof v.power !== "number" || !Number.isFinite(v.power) || v.power < 0 || v.power > 1)) return false;
  if (v.action === "drive") return typeof v.throttle === "number" && Number.isFinite(v.throttle) && Math.abs(v.throttle) <= 1 && typeof v.steer === "number" && Number.isFinite(v.steer) && Math.abs(v.steer) <= 1 && typeof v.drift === "boolean" && !["x","z","yawRad","position"].some(key => key in v);
  if (v.action === "putt") return typeof v.yawRad === "number" && Math.abs(v.yawRad) <= Math.PI && typeof v.power === "number" && Number.isFinite(v.power) && v.power >= 0 && v.power <= 1;
  if (v.action === "move") return typeof v.from === "string" && typeof v.to === "string";
  if (v.action === "release")
    return (
      typeof v.yawRad === "number" &&
      Math.abs(v.yawRad) <= Math.PI &&
      typeof v.elevationRad === "number" &&
      v.elevationRad >= BASKETBALL_MIN_ELEVATION_RAD &&
      v.elevationRad <= BASKETBALL_MAX_ELEVATION_RAD
    );

  return true;
}
export function activityLocalPosition(
  position: { x: number; z: number },
  prop: { x: number; z: number; rotation: number },
) {
  const x = position.x - prop.x,
    z = position.z - prop.z;
  return {
    x: x * Math.cos(prop.rotation) - z * Math.sin(prop.rotation),
    z: x * Math.sin(prop.rotation) + z * Math.cos(prop.rotation),
  };
}
