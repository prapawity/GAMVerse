import { isValidMovementInput, type MovementInput, type PlayerState } from "@gammyverse/shared";
import { standForMovement } from "./personSignals.js";
type MovementRoom = { onMessage(event: string, handler: (client: { sessionId: string }, payload: unknown) => void): void };
type MovementState = {
  player(id: string): PlayerState | undefined;
  inputs: Map<string, MovementInput & { receivedAt: number }>;
  stopTravel(id: string): void;
  activity(id: string, nowMs: number): void;
};

/** Preserve the last intent in a burst, including a stop behind delayed movement packets. */
export function registerMovementMessages(room: MovementRoom, state: MovementState) {
  room.onMessage("input", (client, payload) => {
    if (!isValidMovementInput(payload)) return;
    const player = state.player(client.sessionId);
    if (!player) return;
    // Manual direction cancels even a pending desk lookup, before an online movement can be applied.
    const moving = payload.x !== 0 || payload.z !== 0;
    if (moving) state.stopTravel(client.sessionId);
    if (player.presence !== "online") return;
    const nowMs = performance.now();
    state.inputs.set(client.sessionId, { x: payload.x, z: payload.z, sprint: payload.sprint === true, facingYaw: payload.facingYaw, receivedAt: nowMs });
    if (payload.moveSeq !== undefined) player.lastMoveSeq = payload.moveSeq;
    if (moving) standForMovement(player);
    state.activity(client.sessionId, nowMs);
  });
}
