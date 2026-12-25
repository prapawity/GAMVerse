/** own: what stands on the tag of the person at this computer ("You"), in their language. Name decoration is based only on the authenticated role in server presence. */
export function playerName(player: { displayName: string; isMaintainer?: boolean }, own: string | null = null): string {
  const name = own ?? player.displayName;
  return player.isMaintainer === true ? `${name} (MAINTAINER)` : name;
}
