import { isValidMovementInput, type MovementInput, type PlayerState } from "@gammyverse/shared";
type MovementRoom = { onMessage(event: string, handler: (client: { sessionId: string }, payload: unknown) => void): unknown };
type MovementState = {
  player(id: string): PlayerState | undefined;
  inputs: Map<string, MovementInput & { sprint: boolean; receivedAt: number }>;
  stopTravel(id: string): void;
  activity(id: string, nowMs: number): void;
};

/** Keep every validated intent in arrival order, including stops behind a delayed burst. */
export function registerMovementMessages(room: MovementRoom, state: MovementState) {
  room.onMessage("input", (client, payload) => {
    if (!isValidMovementInput(payload)) return;
    const player = state.player(client.sessionId);
    if (!player || player.presence !== "online") return;
    const nowMs = performance.now();
    state.inputs.set(client.sessionId, {
      x: payload.x,
      z: payload.z,
      sprint: payload.sprint === true,
      facingYaw: payload.facingYaw,
      receivedAt: nowMs,
    });
    if (payload.moveSeq !== undefined) player.lastMoveSeq = payload.moveSeq;
    if (payload.x !== 0 || payload.z !== 0) {
      state.stopTravel(client.sessionId);
      player.sittingPropId = "";
      player.dancing = false;
    }
    state.activity(client.sessionId, nowMs);
  });
}
