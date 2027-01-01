import { kartCameraPose } from "./kartVisual";
import { golfCameraPose } from "./golfVisual";
import { FOOTBALL_ACTION_DURATION_MS, GOLF_ACTION_DURATION_MS, BASKETBALL_ACTION_DURATION_MS, BASKETBALL_HOOP_DISTANCE_M, type ActivitySnapshot, type RoomLayoutProp } from "@gammyverse/shared";

const SPORTS_FOV_DEG = 48;
const CAMERA_ELEVATION_RAD = 0.88;
const HORIZONTAL_FRAME_FRACTION = 0.94;
const VERTICAL_FRAME_FRACTION = 0.9;
const COURT_PADDING_M = 0.6;
const PORTRAIT_COURT_LIFT_NDC = 0.27;
type Point = { x: number; y: number; z: number };
type Input = { state: ActivitySnapshot; prop: RoomLayoutProp; sessionId: string; aspect: number; groundY?: number; offsetX?: number; offsetZ?: number };

/** Assisted shooting turns only the rendered body; authoritative movement remains the server's. */
export function sportsActionFacing(states: readonly ActivitySnapshot[], props: readonly RoomLayoutProp[], sessionId: string, position: { x: number; z: number }, nowMs: number) {
  const football = states.find(state => { const action = state.football?.actions[sessionId]; return action && nowMs >= action.startedAtMs && nowMs - action.startedAtMs < FOOTBALL_ACTION_DURATION_MS[action.kind]; });
  const footballProp = football && props.find(prop => prop.id === football.propId);
  const velocity = football?.football?.ball.velocity;
  if (footballProp && velocity && Math.hypot(velocity.x, velocity.z) > 0.1) return footballProp.rotation + Math.atan2(velocity.x, velocity.z);
  const golf = states.find(state => { const at = state.golf?.balls[sessionId]?.lastPuttAtMs; return at !== undefined && nowMs - at < GOLF_ACTION_DURATION_MS; });
  const golfBall = golf?.golf?.balls[sessionId], golfProp = golf && props.find(prop => prop.id === golf.propId);
  if (golfBall && golfProp) return golfProp.rotation + Math.atan2(golfBall.velocity.x, golfBall.velocity.z);
  const state = states.find(state => state.basketball && (state.basketball.chargingSessionId === sessionId ||
    state.basketball.actions?.[sessionId]?.kind === "shoot" && nowMs - state.basketball.actions[sessionId].startedAtMs < BASKETBALL_ACTION_DURATION_MS.shoot));
  const player = state?.players.find(player => player.sessionId === sessionId), prop = state && props.find(prop => prop.id === state.propId);
  if (!player?.team || !prop) return undefined;
  const hoopZ = player.team === "orange" ? BASKETBALL_HOOP_DISTANCE_M : -BASKETBALL_HOOP_DISTANCE_M;
  return Math.atan2(prop.x + Math.sin(prop.rotation) * hoopZ - position.x, prop.z + Math.cos(prop.rotation) * hoopZ - position.z);
}

/** A stable court view with headroom for slow high flights and room for the game controls. */
export function sportsCameraPose({ state, prop, sessionId, aspect, groundY = 0, offsetX = 0, offsetZ = 0 }: Input) {
  if (state.kind === "kart") return kartCameraPose({state,prop,sessionId,aspect,groundY,offsetX,offsetZ});
  if (state.kind === "golf") return golfCameraPose(state, prop, sessionId, aspect, groundY, offsetX, offsetZ);
  if (state.kind !== "tennis" && state.kind !== "badminton" && state.kind !== "basketball" && state.kind !== "pingpong" && state.kind !== "football") return undefined;
  const player = state.players.find(player => player.sessionId === sessionId);
  if (!player?.team) return undefined;
  const side = player.team === "orange" ? -1 : 1;
  const targetY_M = state.kind === "football" ? 0.5 : state.kind === "pingpong" ? 1 : state.kind === "badminton" || state.kind === "tennis" ? 1.2 : 1.7;
  const heightM = state.kind === "football" ? 2.4 : state.kind === "pingpong" ? 2.5 : state.kind === "badminton" || state.kind === "tennis" ? 5 : 6.5;
  const halfWidthM = prop.width / 2 + COURT_PADDING_M;
  const halfDepthM = prop.depth / 2 + COURT_PADDING_M;
  const sin = Math.sin(CAMERA_ELEVATION_RAD), cos = Math.cos(CAMERA_ELEVATION_RAD);
  const tangentV = Math.tan(SPORTS_FOV_DEG * Math.PI / 360) * VERTICAL_FRAME_FRACTION;
  const tangentH = Math.tan(SPORTS_FOV_DEG * Math.PI / 360) * Math.max(0.25, aspect) * HORIZONTAL_FRAME_FRACTION;
  let distanceM = 0;
  const points = [-halfWidthM, halfWidthM].flatMap(x => [-halfDepthM, halfDepthM].flatMap(z => [0, 2].map(y => ({ x, y, z }))));
  points.push({ x: -1, y: heightM, z: 0 }, { x: 1, y: heightM, z: 0 });
  for (const { x, y, z } of points) {
    const dy = y - targetY_M;
    const cameraDepthM = dy * sin + z * side * cos;
    const upM = dy * cos - z * side * sin;
    distanceM = Math.max(distanceM, cameraDepthM + Math.max(Math.abs(x) / tangentH, Math.abs(upM) / tangentV));
  }
  const rotation = prop.rotation, center = { x: prop.x + offsetX, y: groundY, z: prop.z + offsetZ };
  const liftM = aspect < 0.9 ? distanceM * Math.tan(SPORTS_FOV_DEG * Math.PI / 360) * PORTRAIT_COURT_LIFT_NDC : 0;
  const targetZ_M = side * liftM * sin;
  const localZ_M = side * distanceM * cos + targetZ_M;
  const position: Point = { x: center.x + Math.sin(rotation) * localZ_M, y: groundY + targetY_M + distanceM * sin - liftM * cos, z: center.z + Math.cos(rotation) * localZ_M };
  const lookAt: Point = { x: center.x + Math.sin(rotation) * targetZ_M, y: groundY + targetY_M - liftM * cos, z: center.z + Math.cos(rotation) * targetZ_M };
  return { position, lookAt, fov: SPORTS_FOV_DEG, yawRad: Math.atan2(position.x - lookAt.x, position.z - lookAt.z) };
}
