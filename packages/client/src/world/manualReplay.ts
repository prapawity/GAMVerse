import {
  ghostCollisionWorld,
  REALTIME_TICK_INTERVAL_MS,
  movementDelta,
  movePlayer,
  travelSpeedMps,
  zoneAtWithExitMargin,
  type MovementInput,
  type Position,
  type RoomLayout,
  type WorldConfig,
} from "@gammyverse/shared";

const MAX_CONTINUOUS_FRAME_MS = 100;
const MAX_REGULAR_TARGET_TICKS = 1.5;
const STRAIGHT_TOLERANCE_M = 0.000001;
const PACE_LATERAL_TOLERANCE_M = 0.001;
export type ReplayCommand = {
  atMs: number;
  input: MovementInput;
  ghost: boolean;
};
const moving = (input: MovementInput) => input.x !== 0 || input.z !== 0;

/** Direction/ghost runs share one reserved tick per continuous sequence. Stops and sharp reversals split sequences. */
export function replayManualRuns(
  own: Position & { ridingHorse?: boolean },
  commands: readonly ReplayCommand[],
  layout: RoomLayout,
  world: WorldConfig,
  nowMs: number,
  predictionLimitMs: number,
): Position {
  const room = zoneAtWithExitMargin(own, layout.zones)?.id;
  const runs: {
    startMs: number;
    endMs: number;
    sequenceEndMs: number;
    input: MovementInput;
    ghost: boolean;
  }[] = [];
  let sequenceStart = 0;
  const finishSequence = (endMs: number) => {
    for (let at = sequenceStart; at < runs.length; at++)
      runs[at]!.sequenceEndMs = endMs;
    sequenceStart = runs.length;
  };
  for (let at = 0; at < commands.length; at++) {
    const command = commands[at]!;
    const previous = commands[at - 1];
    if (!moving(command.input)) {
      finishSequence(command.atMs);
      continue;
    }
    if (
      previous &&
      moving(previous.input) &&
      previous.input.x * command.input.x + previous.input.z * command.input.z <=
        0
    ) {
      finishSequence(command.atMs);
    }
    const endMs = Math.min(nowMs, commands[at + 1]?.atMs ?? nowMs);
    const run = runs.at(-1);
    if (
      run &&
      previous &&
      moving(previous.input) &&
      run.ghost === command.ghost &&
      run.input.x === command.input.x &&
      run.input.z === command.input.z &&
      run.input.sprint === command.input.sprint
    ) {
      run.endMs = endMs;
    } else {
      runs.push({
        startMs: command.atMs,
        endMs,
        sequenceEndMs: nowMs,
        input: command.input,
        ghost: command.ghost,
      });
    }
  }
  finishSequence(nowMs);
  let place = { x: own.x, z: own.z };
  for (const run of runs) {
    const speedMps = travelSpeedMps(world.movementSpeed, false, false, undefined, run.input.sprint);
    const startMs = Math.max(run.startMs, nowMs - predictionLimitMs);
    const endMs = Math.min(
      run.endMs,
      run.sequenceEndMs - REALTIME_TICK_INTERVAL_MS,
    );
    const config = {
      ...(run.ghost ? ghostCollisionWorld(world) : world),
      movementSpeed: speedMps,
    };
    const fullDelta = movementDelta(
      run.input,
      REALTIME_TICK_INTERVAL_MS / 1000,
      speedMps,
    );
    for (let ms = startMs; ms < endMs; ms += REALTIME_TICK_INTERVAL_MS) {
      const durationMs = Math.min(REALTIME_TICK_INTERVAL_MS, endMs - ms);
      const full = movePlayer(
        place,
        run.input,
        REALTIME_TICK_INTERVAL_MS / 1000,
        config,
      );
      if (zoneAtWithExitMargin(full, layout.zones)?.id !== room) return place;
      if (durationMs < REALTIME_TICK_INTERVAL_MS) {
        // Never use tiny collision substeps to creep past the endpoint of a server tick.
        // A partial step is allowed only when its whole tick is unobstructed and straight.
        if (
          Math.abs(full.x - place.x - fullDelta.x) > STRAIGHT_TOLERANCE_M ||
          Math.abs(full.z - place.z - fullDelta.z) > STRAIGHT_TOLERANCE_M
        )
          break;
        const partial = movePlayer(place, run.input, durationMs / 1000, config);
        if (zoneAtWithExitMargin(partial, layout.zones)?.id !== room)
          return place;
        place = partial;
      } else {
        place = full;
      }
    }
  }
  return place;
}

/** Pace regular straight held targets at the real travel speed, filling the gaps between snapshots.
 * Large, lateral, backward, room-changing or interrupted frames stay authoritative immediately.
 */
export function paceManualTarget(
  shown: Position,
  target: Position,
  input: MovementInput,
  ghost: boolean,
  ridingHorse: boolean,
  layout: RoomLayout,
  world: WorldConfig,
  deltaMs: number,
): Position {
  if (deltaMs < 0 || deltaMs > MAX_CONTINUOUS_FRAME_MS) return target;
  const speedMps = travelSpeedMps(world.movementSpeed, false, false, undefined, input.sprint);
  const velocity = movementDelta(input, 1, speedMps);
  const speed = Math.hypot(velocity.x, velocity.z);
  if (speed === 0) return target;
  const dx = target.x - shown.x,
    dz = target.z - shown.z;
  const forward = (dx * velocity.x + dz * velocity.z) / speed;
  const lateral = Math.abs(dx * velocity.z - dz * velocity.x) / speed;
  if (
    forward < 0 ||
    lateral > PACE_LATERAL_TOLERANCE_M ||
    forward >
      (speed * REALTIME_TICK_INTERVAL_MS * MAX_REGULAR_TARGET_TICKS) / 1000
  )
    return target;
  const room = zoneAtWithExitMargin(shown, layout.zones)?.id;
  if (room !== zoneAtWithExitMargin(target, layout.zones)?.id) return target;
  const durationS = Math.min(deltaMs / 1000, forward / speed);
  const next = movePlayer(shown, input, durationS, {
    ...(ghost ? ghostCollisionWorld(world) : world),
    movementSpeed: speedMps,
  });
  const intended = movementDelta(input, durationS, speedMps);
  if (
    Math.abs(next.x - shown.x - intended.x) > STRAIGHT_TOLERANCE_M ||
    Math.abs(next.z - shown.z - intended.z) > STRAIGHT_TOLERANCE_M
  )
    return target;
  return zoneAtWithExitMargin(next, layout.zones)?.id === room ? next : target;
}
