import { indoorVoiceRoomAt, type RoomLayout } from "@gammyverse/shared";

type PlacedPlayer = { username: string; presence: string; x: number; z: number };

/** Effective distance for proximity audio. An enclosed room plays at full volume throughout. */
export function distanceToPlayer(players: ReadonlyMap<string, PlacedPlayer>, localSessionId: string | null, username: string, layout?: RoomLayout | null): number | null {
  const local = localSessionId ? players.get(localSessionId) : undefined;
  const here = local && layout ? indoorVoiceRoomAt(layout, local) : undefined;
  const wanted = username.toLocaleLowerCase();
  let nearest: number | null = null;
  if (local) for (const [sessionId, player] of players) {
    if (sessionId === localSessionId || player.presence !== "online" || player.username.toLocaleLowerCase() !== wanted) continue;
    if (layout && indoorVoiceRoomAt(layout, player) !== here) continue;
    const distance = here === undefined ? Math.hypot(local.x - player.x, local.z - player.z) : 0;
    if (nearest === null || distance < nearest) nearest = distance;
  }
  return nearest;
}
