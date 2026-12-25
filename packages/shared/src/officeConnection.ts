// The rules of the line between a browser and its office room that both sides must agree on.
import packageInfo from "../package.json" with { type: "json" };

/** The release this code was built from. Browser and server compare it after every join. */
export const APP_VERSION: string = packageInfo.version;

// Why a connection ended. Colyseus closes with 1000-1015 and 4000-4010 by itself, so the app's own codes start
// at 4011. 4004 is older, unused by Colyseus, and stays: tabs from before an update still understand it.
/** Colyseus stops in an orderly way (every deploy). The new server is ready within seconds: come back. */
export const SERVER_RESTART_CLOSE_CODE = 4001;
export const OFFICE_DELETED_CLOSE_CODE = 4004;
/** The same account opened the office somewhere else. Coming back by itself would throw that session out. */
export const SESSION_REPLACED_CLOSE_CODE = 4011;
/** The person is no longer a member, and for nothing else: the app takes the office off their list. */
export const ACCESS_REVOKED_CLOSE_CODE = 4012;
/** The sign-in of this connection ended, for example by a new password. A tab with the new sign-in comes back. */
export const SIGN_IN_CHANGED_CLOSE_CODE = 4013;
/** The furniture leaves this person no free place to stand. They are still a member, so the app tries again. */
export const NO_PLACE_CLOSE_CODE = 4014;

/** Why a join was refused. Colyseus hands the number to the browser as the HTTP status, so they are HTTP statuses. */
export const OFFICE_JOIN_REFUSAL = {
  signIn: 401,
  access: 403,
  openElsewhere: 409,
  full: 423,
  tooMany: 429,
  starting: 503,
} as const;

export type OfficeJoinOptions = {
  officeId: string;
  /** Where the person stood last. Only a wish: the room checks it. */
  lastPosition?: { x: number; z: number };
  /** A random name the browser tab gives itself, so the room can tell "the same tab again" from "opened elsewhere". */
  tab?: string;
  /** The app comes back by itself after a lost connection. It must not throw out a newer session of the same person. */
  comeback?: true;
  /** This browser loads the map over HTTP; over the office line it only needs the number of the newest one. */
  mapByHttp?: true;
};

// Lower case only: the office id is also the room's filter, and another spelling would open a second room.
const OFFICE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TAB_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

function readRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export function isOfficeId(value: unknown): value is string {
  return typeof value === "string" && OFFICE_ID_PATTERN.test(value);
}

/** What a browser may say when it joins. A bad position is dropped; anything else that is wrong refuses the join. */
export function readOfficeJoinOptions(value: unknown): OfficeJoinOptions | null {
  const options = readRecord(value);
  if (!options || !isOfficeId(options.officeId)) return null;
  const { tab, comeback, mapByHttp } = options;
  if (tab !== undefined && (typeof tab !== "string" || !TAB_PATTERN.test(tab))) return null;
  if (comeback !== undefined && (typeof comeback !== "boolean" || comeback && tab === undefined)) return null;
  const position = readRecord(options.lastPosition);
  const { x, z } = position ?? {};
  return {
    officeId: options.officeId,
    ...(typeof x === "number" && typeof z === "number" && Number.isFinite(x) && Number.isFinite(z) ? { lastPosition: { x, z } } : {}),
    ...(typeof tab === "string" ? { tab } : {}),
    ...(comeback === true ? { comeback } : {}),
    ...(mapByHttp === true ? { mapByHttp } : {}),
  };
}

/** GET <path>/<office id>: the map of the open office for the people inside. The realtime process answers, as for everything below /media. */
export const OFFICE_MAP_PATH = "/media/office-map";
/** Room to browser: the number of the newest map the room has. A browser with another number loads the map. */
export const MAP_REVISION_EVENT = "map-revision";
export function isMapRevision(value: unknown): value is { revision: number } {
  const revision = readRecord(value)?.revision;
  return typeof revision === "number" && Number.isSafeInteger(revision) && revision >= 0;
}

/** Room to browser: the release the server runs. */
export const SERVER_VERSION_EVENT = "server-version";
export function isServerVersion(value: unknown): value is { version: string } {
  const version = readRecord(value)?.version;
  return typeof version === "string" && version.length > 0 && version.length <= 64;
}

/** Room to browser: what the person may do in this office changed while connected. */
export const OFFICE_ROLE_EVENT = "office-role";
const OFFICE_ROLES = ["owner", "admin", "user", "maintainer"] as const;
export function isOfficeRoleChange(value: unknown): value is { role: (typeof OFFICE_ROLES)[number] } {
  return (OFFICE_ROLES as readonly unknown[]).includes(readRecord(value)?.role);
}

/** The page asks the office this often whether it is still there. */
export const LINE_ASK_INTERVAL_MS = 2_000;
/** No sign of life for this long after a question: the line is dead. Bad Wi-Fi often pauses for up to 6 s and goes on; the room takes everything that was held up meanwhile. */
export const LINE_ANSWER_LIMIT_MS = 7_500;
