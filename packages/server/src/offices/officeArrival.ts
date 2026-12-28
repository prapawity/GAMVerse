import { defaultAvailability, readOfficeJoinOptions, type AvailabilityProfile, type OfficeJoinOptions, type WorldConfig } from "@gammyverse/shared";
import { findAccessibleSpawn } from "./privateMovement.js";
import type { SessionSecurity } from "./sessionSecurity.js";

export const NO_PLACE_LABEL = "There is no free place to stand in this office.";
export const OFFICE_RESTARTING_LABEL = "The office is starting again. Please try again.";
export const REPLACED_SESSION_REASON = "This account connected from another session.";
type Position = { x: number; z: number };
type Person = Position & { username: string };

export interface OfficePlaces {
  capacity: number;
  onlineOthers(username: string): number;
  openElsewhere(username: string, tab: string | undefined): boolean;
}

export function officePlaces(
  capacity: () => number,
  players: ReadonlyMap<string, { username: string; presence: string }>,
  security: Pick<SessionSecurity, "activeSession" | "tab">,
): OfficePlaces {
  return {
    get capacity() { return capacity(); },
    onlineOthers: username => [...players.values()].filter(player => player.presence === "online" && player.username !== username).length,
    // A socket that broke while joining can leave a name without an avatar.
    openElsewhere: (username, tab) => {
      const active = security.activeSession(username);
      return active !== undefined && players.has(active) && security.tab(active) !== tab;
    },
  };
}

/** Capacity counts people with live avatars; a returning tab cannot displace a newer one. */
export function joinPlaceRefusal(places: OfficePlaces, username: string, join: OfficeJoinOptions) {
  if (join.comeback && places.openElsewhere(username, join.tab)) return { reason: "openElsewhere" as const, message: "This office is open in another tab or on another device." };
  if (places.onlineOthers(username) >= places.capacity) return { reason: "full" as const, message: `This office is full (${places.capacity} people).` };
  return undefined;
}

interface ArrivalAccess {
  session: { username: string; nickname: string | null; role: string; characterId: string | null };
  token: string;
  join: OfficeJoinOptions;
  role: string;
}
interface AuthenticationPorts {
  now(): number;
  readAccess(): Promise<ArrivalAccess>;
  officeId(): string;
  identity(username: string, token: string): string;
  markUserActive(username: string): Promise<unknown>;
  markOfficeActive(officeId: string): Promise<unknown>;
  loadAvailability(username: string, maintainer: boolean): Promise<AvailabilityProfile> | undefined;
  shuttingDown(): boolean;
  places: OfficePlaces;
  people(): Iterable<[string, Pick<Person, "username">]>;
  security: Pick<SessionSecurity, "activeSession" | "activate">;
  checked(sessionId: string, askedAtMs: number): void;
  replace(existingSessionId: string, username: string): void;
  refuse(reason: "access" | "starting" | "openElsewhere" | "full", message: string): Error;
}

/** Socket authentication repeats access checks because the reserved seat may be a minute old. */
export async function authenticateOfficeArrival(sessionId: string, ports: AuthenticationPorts) {
  const askedAtMs = ports.now();
  const { session, token, join, role } = await ports.readAccess();
  if (join.officeId !== ports.officeId()) throw ports.refuse("access", "This seat belongs to another office.");
  const identity = ports.identity(session.username, token);
  await ports.markUserActive(session.username);
  await ports.markOfficeActive(join.officeId);
  const availability = await ports.loadAvailability(session.username, session.role === "maintainer") ?? defaultAvailability();
  if (ports.shuttingDown()) throw ports.refuse("starting", OFFICE_RESTARTING_LABEL);
  const refusal = joinPlaceRefusal(ports.places, session.username, join);
  if (refusal) throw ports.refuse(refusal.reason, refusal.message);
  const existingSessionIds = replacementSessions(ports.people(), ports.security.activeSession(session.username), sessionId, session.username);
  ports.security.activate(session.username, sessionId, token, join.tab);
  ports.checked(sessionId, askedAtMs);
  for (const existingSessionId of existingSessionIds) {
    if (existingSessionId !== sessionId) ports.replace(existingSessionId, session.username);
  }
  return { ...session, officeId: join.officeId, roomKey: "lobby", officeRole: role, mediaIdentity: identity, availability };
}

/** A new connection replaces every older avatar of this account, including one with a reserved seat. */
export function replacementSessions(
  players: Iterable<[string, Pick<Person, "username">]>, activeSessionId: string | undefined,
  sessionId: string, username: string,
) {
  return new Set([
    ...(activeSessionId ? [activeSessionId] : []),
    ...[...players].filter(([id, player]) => id !== sessionId && player.username === username).map(([id]) => id),
  ]);
}

/** The suggested return place still has to pass the authoritative map and occupancy checks. */
export function arrivalSpawn(
  sessionId: string, username: string, options: unknown, players: Iterable<[string, Position]>, accessWorld: () => WorldConfig,
  takeovers: Map<string, Position & { sessionId: string }>,
) {
  const occupied = [...players].filter(([id]) => id !== sessionId).map(([, player]) => ({ x: player.x, z: player.z }));
  const world = accessWorld();
  const takenOver = takeovers.get(username);
  takeovers.delete(username);
  const preferredPosition = takenOver?.sessionId === sessionId ? takenOver : readOfficeJoinOptions(options)?.lastPosition ?? null;
  return findAccessibleSpawn(occupied, world, preferredPosition);
}

interface ReplacementPorts {
  revokeSpotlight(sessionId: string): void;
  expireGrace(sessionId: string): void;
  security: Pick<SessionSecurity, "cancelSeat" | "finish">;
  report(existingSessionId: string, replacementSessionId: string, username: string): void;
  leave(sessionId: string): void;
  ghostOff(sessionId: string): void;
  player(sessionId: string): Position | undefined;
  takeovers: Map<string, Position & { sessionId: string }>;
  removePlayer(sessionId: string): void;
  refreshVehicles(): void;
  clearSession(sessionId: string): void;
}

/** Invalidating the old seat precedes removing its avatar, so a late return cannot restore it. */
export function replaceOfficeSession(existingSessionId: string, sessionId: string, username: string, ports: ReplacementPorts) {
  ports.revokeSpotlight(existingSessionId);
  ports.expireGrace(existingSessionId);
  ports.security.cancelSeat(existingSessionId, REPLACED_SESSION_REASON);
  ports.report(existingSessionId, sessionId, username);
  ports.leave(existingSessionId);
  ports.ghostOff(existingSessionId);
  const replaced = ports.player(existingSessionId);
  if (replaced) ports.takeovers.set(username, { sessionId, x: replaced.x, z: replaced.z });
  ports.removePlayer(existingSessionId);
  ports.refreshVehicles();
  ports.clearSession(existingSessionId);
  ports.security.finish(username, existingSessionId);
}
