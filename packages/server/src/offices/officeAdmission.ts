import { ServerError, type AuthContext } from "@colyseus/core";
import { OFFICE_JOIN_REFUSAL, readOfficeJoinOptions, type OfficeJoinOptions } from "@gammyverse/shared";
import { networkOf } from "../http/clientKey.js";
import { createWriteRateLimiter } from "../http/writeRateLimit.js";
import { logServerError } from "../infra/logger.js";
import type { OfficeRoomDirectory } from "./officeRoomDirectory.js";

const DEFAULT_OFFICE_CAPACITY_PEOPLE = 150;
/** Colyseus counts reserved seats and the 20 s held for dropped connections. Its own limit must stay out of the way. */
const SEATS_PER_PERSON = 3;
const LIMIT_WINDOW_MS = 60_000;
/** Above a tab that comes back every ten seconds, far below what fills the seats. */
export const JOINS_PER_ACCOUNT = 30;
/** A whole company may share one address and come back at once after a restart, some of them several times. */
export const JOINS_PER_ADDRESS = 1_200;

const MAINTAINER_ROLE = "maintainer";
const SESSION_COOKIE_PREFIX = "gv_session=";
const OFFICE_UNAVAILABLE_LABEL = "The office is not available right now. Please try again.";

/** The only door into an office. Joining by room id or creating a room would go around the office id or open a second room. */
export const OFFICE_JOIN_METHODS = ["joinOrCreate"];

export function refuseJoin(reason: keyof typeof OFFICE_JOIN_REFUSAL, message: string) {
  return new ServerError(OFFICE_JOIN_REFUSAL[reason], message);
}

type JoinAccount = { username: string; nickname: string | null; role: string; characterId: string | null };
export interface JoinQueries {
  account(token: string): Promise<JoinAccount | null>;
  officeRole(username: string, officeId: string, maintainer: boolean): Promise<string | null>;
}

/** Who wants to enter which office. Only the session cookie says who; the office role is read again every time. */
export async function readJoinAccess(options: unknown, headers: Headers, queries: JoinQueries) {
  const allowedOrigins = (process.env.CLIENT_ORIGIN ?? "http://localhost:5173").split(",").map(value => value.trim());
  const origin = headers.get("origin");
  if (!origin || !allowedOrigins.includes(origin)) throw refuseJoin("access", "Origin is not allowed.");
  const token = (headers.get("cookie") ?? "").split(";").map(part => part.trim()).find(part => part.startsWith(SESSION_COOKIE_PREFIX))?.slice(SESSION_COOKIE_PREFIX.length);
  const session = token ? await queries.account(token) : null;
  if (!token || !session) throw refuseJoin("signIn", "Authentication required. Please sign in.");
  if (!session.characterId) throw refuseJoin("access", "Choose your character before entering the office.");
  const join = readOfficeJoinOptions(options);
  if (!join) throw refuseJoin("access", "Choose an office before joining.");
  const role = await queries.officeRole(session.username, join.officeId, session.role === MAINTAINER_ROLE);
  if (!role) throw refuseJoin("access", "You need an invitation to join this office.");
  return { session, token, join, role };
}

export interface OfficePlaces {
  capacity: number;
  /** People with a live connection, without this one. A seat held for a dropped connection is not a person. */
  onlineOthers(username: string): number;
  openElsewhere(username: string, tab: string | undefined): boolean;
}

export function requirePlace(places: OfficePlaces, username: string, join: OfficeJoinOptions) {
  if (join.comeback && places.openElsewhere(username, join.tab)) throw refuseJoin("openElsewhere", "This office is open in another tab or on another device.");
  if (places.onlineOthers(username) >= places.capacity) throw refuseJoin("full", `This office is full (${places.capacity} people).`);
}

export function readOfficeCapacity(env: NodeJS.ProcessEnv = process.env) {
  const people = Number(env.ROOM_MAX_CLIENTS ?? DEFAULT_OFFICE_CAPACITY_PEOPLE);
  if (!Number.isInteger(people) || people < 1) throw new Error("ROOM_MAX_CLIENTS must be a positive integer.");
  return { people, seats: people * SEATS_PER_PERSON };
}

/** The address our own proxy saw. Without a trusted proxy setting everybody would share one address, so there is none. */
function proxiedAddress(headers: Headers, env: NodeJS.ProcessEnv) {
  const address = env.TRUST_PROXY_HEADERS === "1" && headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return address ? networkOf(address) : null;
}

type AdmissionDependencies = JoinQueries & {
  rooms: Pick<OfficeRoomDirectory<{ places: OfficePlaces }>, "admit" | "openRoom">;
  env?: NodeJS.ProcessEnv;
  now?: () => number;
};

/**
 * The check on the plain HTTP request, before a seat is given or a room is opened. The room checks access again when the
 * socket opens, because a seat can be used up to a minute later.
 */
export function createOfficeAdmission({ rooms, env = process.env, now, ...queries }: AdmissionDependencies) {
  const accounts = createWriteRateLimiter(JOINS_PER_ACCOUNT, LIMIT_WINDOW_MS, now);
  const addresses = createWriteRateLimiter(JOINS_PER_ADDRESS, LIMIT_WINDOW_MS, now);
  const tooMany = () => refuseJoin("tooMany", "Too many tries to enter the office. Wait a minute.");
  return async (options: unknown, context: Pick<AuthContext, "headers">): Promise<true> => {
    const address = proxiedAddress(context.headers, env);
    if (address && addresses.check(address) > 0) throw tooMany();
    try {
      const { session, join } = await readJoinAccess(options, context.headers, queries);
      if (accounts.check(session.username) > 0) throw tooMany();
      if (!await rooms.admit(join.officeId)) throw refuseJoin("starting", "The office is still starting. Please try again.");
      const room = rooms.openRoom(join.officeId);
      if (room) requirePlace(room.places, session.username, join);
      // Only "yes": with data here Colyseus would skip the room's own check on the socket.
      return true;
    } catch (error) {
      if (error instanceof ServerError) throw error;
      logServerError("realtime", "office.admission.failed", error);
      throw refuseJoin("starting", OFFICE_UNAVAILABLE_LABEL);
    }
  };
}
