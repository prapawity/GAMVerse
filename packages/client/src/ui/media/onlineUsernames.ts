/** Who is really in the office now. Somebody whose line is lost is still shown on the map, but is not here. */
export function onlineUsernames(players: Iterable<{ username: string; presence: string }>): ReadonlySet<string> {
  return new Set([...players].filter(player => player.presence === "online").map(player => player.username));
}
