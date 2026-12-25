type PlacedPlayer = { username: string; presence: string; x: number; z: number };

/** Blocks between the local person and somebody else, or null when one of them is not in the office. */
export function distanceToPlayer(players: ReadonlyMap<string, PlacedPlayer>, localSessionId: string | null, username: string): number | null {
  const local = localSessionId ? players.get(localSessionId) : undefined;
  const wanted = username.toLocaleLowerCase();
  let nearest: number | null = null;
  if (local) for (const [sessionId, player] of players) {
    if (sessionId === localSessionId || player.presence !== "online" || player.username.toLocaleLowerCase() !== wanted) continue;
    const distance = Math.hypot(local.x - player.x, local.z - player.z);
    if (nearest === null || distance < nearest) nearest = distance;
  }
  return nearest;
}
