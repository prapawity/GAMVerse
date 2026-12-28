import { isValidRollingChairInput, type PlayerState } from "@gammyverse/shared";

type ChairRoom = {
  onMessage(event: string, handler: (client: { sessionId: string }, payload: unknown) => void): void;
};
type ChairState = {
  player(id: string): PlayerState | undefined;
};

/** Old tabs may still send this message. The retired action never mounts or changes a journey. */
export function registerRollingChairMessages(room: ChairRoom, state: ChairState) {
  room.onMessage("rollingChair", (client, payload) => {
    if (!isValidRollingChairInput(payload)) return;
    const player = state.player(client.sessionId);
    if (!player || player.presence !== "online") return;
    player.rollingChair = false;
  });
}
