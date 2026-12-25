import { requestRealtimeControl } from "../infra/realtimeControl.js";
import { OfficeActionError } from "./officeActionError.js";
import { getOfficeRole } from "./repository.js";

const LEADING_ROLES: readonly (string | null)[] = ["owner", "admin", "maintainer"];
type Player = { username: string; displayName: string; presence: string };

/** The names of the people with a live connection, each once. */
export function namesInside(players: Iterable<Player>): string[] {
  const names = new Map<string, string>();
  for (const player of players) if (player.presence === "online") names.set(player.username, player.displayName || player.username);
  return [...names.values()].sort((first, second) => first.localeCompare(second));
}

/** Who would be sent out when the office is deleted. For the people who run it only. */
export async function readPeopleInside(actor: string, isMaintainer: boolean, officeId: string, dependencies = { role: getOfficeRole, ask: requestRealtimeControl }): Promise<string[]> {
  if (!LEADING_ROLES.includes(await dependencies.role(actor, officeId, isMaintainer))) throw new OfficeActionError(403, "Only the people who run this office can do this.");
  const answer = await dependencies.ask("offices/people", { officeId }).catch(() => null) as { names?: unknown } | null;
  if (!Array.isArray(answer?.names)) throw new OfficeActionError(503, "Could not see who is inside right now.");
  return answer.names.filter((name): name is string => typeof name === "string");
}
