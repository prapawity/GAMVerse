import { weaponAction, type PlayerState, type RoomLayoutZone, type WorldConfig } from "@gammyverse/shared";

const MAX_MUZZLE_OFFSET_M = 4;
const MAX_MUZZLE_HEIGHT_M = 8;
const MIN_SHOT_LENGTH_M = 0.2;
const TRACER_RADIUS_M = 100;
const MELEE_MARGIN_M = 1;
const MIN_RAY_LENGTH_SQ_M2 = 0.01;
const TORSO_HEIGHT_M = 1;
const CAPSULE_HALF_HEIGHT_M = 0.9;
const HORIZONTAL_TOLERANCE_M = 1.6;
const VERTICAL_TOLERANCE_M = 0.9;

type ShotState = {
  players: ReadonlyMap<string, PlayerState>;
  recipients: readonly { sessionId: string; send(event: string, payload: unknown): void }[];
  world(): WorldConfig;
  lastShot: Map<string, number>;
  zones: ReadonlyMap<string, RoomLayoutZone>;
  usernames: ReadonlyMap<string, string>;
};

export function blasterShot(sessionId: string, payload: unknown, state: ShotState) {
  const shooter = state.players.get(sessionId);
  if (!shooter || !shooter.weaponId || typeof payload !== "object" || payload === null) return;
  const shot = payload as { start?: unknown; end?: unknown; targetSessionId?: unknown };
  const readVector = (value: unknown) => {
    if (typeof value !== "object" || value === null || !("x" in value) || !("y" in value) || !("z" in value)) return null;
    const vector = value as { x: unknown; y: unknown; z: unknown };
    if (![vector.x, vector.y, vector.z].every((coordinate) => typeof coordinate === "number" && Number.isFinite(coordinate))) return null;
    return { x: vector.x as number, y: vector.y as number, z: vector.z as number };
  };
  const start = readVector(shot.start);
  const end = readVector(shot.end);
  if (!start || !end) return;
  const now = performance.now();
  const action = weaponAction(shooter.weaponId);
  if (now - (state.lastShot.get(sessionId) ?? 0) < action.cooldownMs) return;
  const world = state.world();
  const sceneX = shooter.x + world.width / 2;
  const sceneZ = shooter.z + world.depth / 2;
  if (Math.hypot(start.x - sceneX, start.z - sceneZ) > MAX_MUZZLE_OFFSET_M || start.y < 0 || start.y > MAX_MUZZLE_HEIGHT_M) return;
  const shotDistance = Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z);
  // Keep both the tracer and hit scan inside a short, predictable range.
  // Map coordinates are expressed in world units, so 10 here is 10 grid
  // blocks/meters in the office map.
  const maxShotRange = action.rangeM;
  if (shotDistance < MIN_SHOT_LENGTH_M || shotDistance > maxShotRange) return;
  state.lastShot.set(sessionId, now);
  const event = { shooterSessionId: sessionId, weaponId: shooter.weaponId, start, end };
  // Send transient tracer events only to active clients within 100 map
  // units of the shooter, rather than broadcasting to the whole office.
  for (const recipient of state.recipients) {
    if (recipient.sessionId === sessionId) continue;
    const observer = state.players.get(recipient.sessionId);
    if (!observer || observer.presence !== "online") continue;
    if (Math.hypot(observer.x - shooter.x, observer.z - shooter.z) <= TRACER_RADIUS_M) recipient.send("blaster-shot", event);
  }
  if (typeof shot.targetSessionId !== "string" || shot.targetSessionId === sessionId) return;
  const target = state.players.get(shot.targetSessionId);
  // The validated muzzle-to-impact segment already enforces the 10-unit
  // range. A second radial check from the avatar origin incorrectly
  // rejected valid hits near the end of the segment because the muzzle is
  // offset forward from the player state position.
  if (!target || target.presence !== "online") return;
  const shooterZone = state.zones.get(sessionId)?.id ?? "public";
  const targetZone = state.zones.get(shot.targetSessionId)?.id ?? "public";
  if (shooterZone !== targetZone) return;
  const targetX = target.x + world.width / 2;
  const targetZ = target.z + world.depth / 2;
  if ((action.kind === "blade" || action.kind === "staff") && Math.hypot(targetX - sceneX, targetZ - sceneZ) > action.rangeM + MELEE_MARGIN_M) return;
  const rayX = end.x - start.x;
  const rayY = end.y - start.y;
  const rayZ = end.z - start.z;
  const rayLengthSq = rayX * rayX + rayY * rayY + rayZ * rayZ;
  if (rayLengthSq < MIN_RAY_LENGTH_SQ_M2) return;
  // Player state positions are authoritative but can trail the rendered
  // avatar by a network tick. Test the shot segment against a vertical
  // capsule around the state position (rather than a single XZ point), so
  // aiming at the torso and small replication delays still count as hits.
  const targetCenter = { x: targetX, y: TORSO_HEIGHT_M, z: targetZ };
  const projection = ((targetCenter.x - start.x) * rayX + (targetCenter.y - start.y) * rayY + (targetCenter.z - start.z) * rayZ) / rayLengthSq;
  if (projection < 0 || projection > 1) return;
  const closestX = start.x + rayX * projection;
  const closestY = start.y + rayY * projection;
  const closestZ = start.z + rayZ * projection;
  const horizontalMiss = Math.hypot(targetX - closestX, targetZ - closestZ);
  const verticalMiss = Math.max(0, Math.abs(targetCenter.y - closestY) - CAPSULE_HALF_HEIGHT_M);
  if (horizontalMiss > HORIZONTAL_TOLERANCE_M || verticalMiss > VERTICAL_TOLERANCE_M) return;
  const username = state.usernames.get(sessionId) ?? "Someone";
  state.recipients.find((recipient) => recipient.sessionId === shot.targetSessionId)?.send("blaster-hit", { shooterName: username });
}
