import { NO_PLACE_CLOSE_CODE, type WorldConfig, type AvailabilityProfile } from "@gammyverse/shared";
import { RECONNECT_STATUS_LIMIT_MS, withinLimit, type ReconnectAnswer } from "./accessCheck.js";
import type { ConnectionGrace } from "./connectionGrace.js";
import { findAccessibleSpawn } from "./privateMovement.js";
import { NO_PLACE_LABEL } from "./officeArrival.js";
import { reconnectRefusalCode, type SessionSecurity } from "./sessionSecurity.js";
import { spotlightDepartureReason, type SpotlightDeparture } from "./spotlight.js";
import type { InputState } from "./movementState.js";

const OFFICE_ACCESS_REVOKED_REASON = "Office access changed. Reopen the office.";

interface DroppedPerson { ridingHorse: boolean; rollingChair: boolean }
interface DropPorts {
  security: Pick<SessionSecurity, "activeSession" | "canReconnect">;
  movementInputs: Pick<Map<string, InputState>, "delete">;
  forgetJourney(sessionId: string): void;
  routes: { delete(sessionId: string): unknown };
  grace: Pick<ConnectionGrace, "hold">;
  departed(sessionId: string): void;
  revokeSpotlight(sessionId: string, reason: SpotlightDeparture): void;
}

/** A brief loss keeps voice and place while clearing every source of movement. */
export function holdDroppedSession(
  sessionId: string, username: string | undefined, player: DroppedPerson | undefined,
  shuttingDown: boolean, code: number | undefined, ports: DropPorts,
) {
  if (shuttingDown) return false;
  if (!username || ports.security.activeSession(username) !== sessionId) return false;
  const reason = spotlightDepartureReason(code, "drop");
  if (reason === "security" || !ports.security.canReconnect(username, sessionId, { accountActive: true, officeMember: true, playerExists: !!player })) {
    ports.revokeSpotlight(sessionId, reason);
    return false;
  }
  ports.movementInputs.delete(sessionId);
  ports.forgetJourney(sessionId);
  if (player) { player.ridingHorse = false; player.rollingChair = false; }
  ports.routes.delete(sessionId);
  ports.grace.hold(sessionId, () => ports.departed(sessionId));
  return true;
}

export interface ReconnectingPerson {
  x: number; z: number; rotation: number; worldVersion: number; isMaintainer: boolean; presence: string;
}
interface ReconnectPorts<Person extends ReconnectingPerson> {
  security: Pick<SessionSecurity, "activeSession" | "canReconnect" | "isRevoked">;
  players: { has(sessionId: string): boolean; get(sessionId: string): Person | undefined; entries(): IterableIterator<[string, Person]> };
  grace: Pick<ConnectionGrace, "expireNow">;
  loadAvailability(username: string, maintainer: boolean): Promise<AvailabilityProfile> | undefined;
  worldVersion(): number;
  accessWorld(sessionId: string): WorldConfig;
  setRole(sessionId: string, role: string): void;
  applyAvailability(player: Person, profile: AvailabilityProfile): void;
  revokeSpotlight(sessionId: string, reason: SpotlightDeparture): void;
  leave(code: number, reason: string): void;
  close(sessionId: string, code: number, reason: string): void;
  readAccess(): Promise<ReconnectAnswer>;
  reportAccessError(error: unknown): void;
  restored(): void;
}

/** Rechecks again after loading status: replacement and revocation can happen during that await. */
export async function restoreOfficeSession<Person extends ReconnectingPerson>(
  sessionId: string, username: string | undefined, ports: ReconnectPorts<Person>,
) {
  const access = await ports.readAccess();
  if (access.error) ports.reportAccessError(access.error);
  const refusalCode = () => {
    const active = ports.security.activeSession(username ?? "");
    return reconnectRefusalCode(access, active !== undefined && active !== sessionId);
  };
  if (!username || !ports.security.canReconnect(username, sessionId, { ...access, playerExists: ports.players.has(sessionId) })) {
    ports.revokeSpotlight(sessionId, "security");
    ports.grace.expireNow(sessionId);
    ports.leave(refusalCode(), OFFICE_ACCESS_REVOKED_REASON);
    return;
  }
  // While the database does not answer, the status stays as the room knows it.
  const loading = access.unchecked ? undefined : ports.loadAvailability(username, access.officeRole === "maintainer");
  const profile = loading && await withinLimit(loading, RECONNECT_STATUS_LIMIT_MS).catch(() => undefined);
  if (ports.security.isRevoked(sessionId) || ports.security.activeSession(username) !== sessionId) {
    ports.grace.expireNow(sessionId);
    ports.leave(refusalCode(), OFFICE_ACCESS_REVOKED_REASON);
    return;
  }
  const player = ports.players.get(sessionId);
  if (player) {
    player.isMaintainer = access.officeRole === "maintainer";
    ports.setRole(sessionId, access.officeRole!);
    if (profile) ports.applyAvailability(player, profile);
    if (player.worldVersion !== ports.worldVersion()) {
      const spawn = findAccessibleSpawn(
        [...ports.players.entries()].filter(([id]) => id !== sessionId).map(([, other]) => ({ x: other.x, z: other.z })),
        ports.accessWorld(sessionId),
      );
      if (!spawn) { ports.close(sessionId, NO_PLACE_CLOSE_CODE, NO_PLACE_LABEL); return; }
      player.x = spawn.x;
      player.z = spawn.z;
      player.rotation = 0;
      player.worldVersion = ports.worldVersion();
    }
    player.presence = "online";
  }
  ports.restored();
}
