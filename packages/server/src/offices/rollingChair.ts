import { canSitOnRollingChair, isValidRollingChairInput, type PlayerState } from "@gammyverse/shared";

type ChairRoom = {
  onMessage(event: string, handler: (client: { sessionId: string }, payload: unknown) => void): void;
};
type ChairState = {
  player(id: string): PlayerState | undefined;
  busy(id: string): boolean;
  cancelTravel?(id: string): void;
  withdrawSeatOffer?(id: string): void;
};

/** Explicit state requests remain safe when a client sends the same request again. */
export function registerRollingChairMessages(room: ChairRoom, state: ChairState) {
  room.onMessage("rollingChair", (client, payload) => {
    if (!isValidRollingChairInput(payload)) return;
    const player = state.player(client.sessionId);
    if (!player || player.presence !== "online") return;
    const seated = "toggle" in payload ? !player.rollingChair : payload.seated;
    if (seated && !canSitOnRollingChair(player, state.busy(client.sessionId))) return;
    if (!seated && player.rollingChair) state.cancelTravel?.(client.sessionId);
    player.rollingChair = seated;
    if (seated) {
      player.dancing = false;
      state.withdrawSeatOffer?.(client.sessionId);
    }
  });
}
