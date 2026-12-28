import { OFFICE_JOIN_REFUSAL, readOfficeJoinOptions, type OfficeJoinOptions } from "../officeConnection.js";
import { encodeInput, readInput } from "./input.js";
import { encodeState, readState } from "./binary.js";
import {
  OFFICE_CLIENT_FRAME_BYTES, OFFICE_CLIENT_MAX_ENTRIES, OFFICE_KIND, OFFICE_MAX_ID_BYTES, OFFICE_MAX_JSON_DEPTH,
  OFFICE_PROTOCOL_VERSION, OFFICE_RETURN_REFUSAL, OFFICE_SERVER_FRAME_BYTES, OFFICE_SERVER_MAX_ENTRIES,
} from "./constants.js";
import { isClientEvent, isServerEvent } from "./events.js";
import type { StateFrame } from "./state.js";

/**
 * One binary WebSocket message per frame. u8 version, u8 kind, body.
 * Kind 1: UTF-8 JSON matching the tagged objects below. JSON numbers are
 * finite binary64, integer counters exactly representable (<= 2^53 - 1).
 * Missing event argument = null. Kinds 2/3: see binary.ts and state.ts. Kind 4: input.ts (only encoding of input).
 *
 * Open /office-socket with Origin and the ordinary gv_session HTTP cookie.
 * First message is join or return. On failure: refused then close. On success:
 * joined, full, then events/patches in order. A ticket is opaque, single-use,
 * bound to this cookie and this seat. Never put it in a URL or persist it.
 * ping -> pong. leave -> close 4000. On an unexpected break, return within
 * RECONNECTION_SEAT_TIMEOUT_SECONDS. A refusal 410 (close 4015) ends return
 * attempts: join afresh with the same tab and comeback=true. See OFFICE_CLOSE.
 */
type Seat = { roomId: string; sessionId: string; ticket: string };
type RoomEvent = { type: "event"; event: string; payload: unknown };
export type ClientFrame = { type: "join"; options: OfficeJoinOptions } | ({ type: "return" } & Seat)
  | RoomEvent | { type: "ping" } | { type: "leave" };
type ServerControl = ({ type: "joined" } & Seat) | { type: "refused"; code: number; message: string }
  | { type: "error"; code: number; message: string } | RoomEvent | { type: "pong" };
export type ServerFrame = ServerControl | StateFrame;

const utf8 = new TextEncoder();
const strictUtf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const refusalCodes = new Set<number>([...Object.values(OFFICE_JOIN_REFUSAL), OFFICE_RETURN_REFUSAL]);
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const only = (v: object, ...keys: string[]) => Object.keys(v).every(key => keys.includes(key));
const isId = (v: unknown) => typeof v === "string" && v.length <= OFFICE_MAX_ID_BYTES && /^[a-zA-Z0-9_-]+$/.test(v);
function validTree(root: unknown, entries: number) {
  function valid(v: unknown, depth: number): boolean {
    if (depth > OFFICE_MAX_JSON_DEPTH || --entries < 0) return false;
    if (!v || typeof v !== "object") return typeof v !== "number" || Number.isFinite(v);
    return Object.keys(v).every(key => key !== "__proto__" && key !== "prototype" && key !== "constructor"
      && key !== "sessionToken" && key !== "cookie" && key !== "passwordHash" && key !== "reconnectionToken"
      && valid((v as Record<string, unknown>)[key], depth + 1));
  }
  return valid(root, 0);
}

function validOptions(v: unknown) {
  if (!isRecord(v) || !only(v, "officeId", "lastPosition", "tab", "comeback", "mapByHttp")) return false;
  const position = v.lastPosition;
  if (position !== undefined && (!isRecord(position) || !only(position, "x", "z")
      || !Number.isFinite(position.x) || !Number.isFinite(position.z))) return false;
  return (v.mapByHttp === undefined || v.mapByHttp === true)
    && (v.comeback === undefined || v.comeback === true) && !!readOfficeJoinOptions(v);
}

function validControl(v: unknown, client: boolean) {
  if (!isRecord(v) || !validTree(v, client ? OFFICE_CLIENT_MAX_ENTRIES : OFFICE_SERVER_MAX_ENTRIES)) return false;
  switch (v.type) {
    case "join": return client && only(v, "type", "options") && validOptions(v.options);
    case "joined":
    case "return": return client === (v.type === "return") && only(v, "type", "roomId", "sessionId", "ticket")
      && isId(v.roomId) && isId(v.sessionId) && isId(v.ticket);
    case "refused":
    case "error": return !client && only(v, "type", "code", "message") && typeof v.message === "string"
      && v.message.length <= 1024 && typeof v.code === "number" && Number.isInteger(v.code)
      && (v.type === "refused" ? refusalCodes.has(v.code) : v.code >= 0 && v.code <= 65535);
    case "event": return only(v, "type", "event", "payload") && typeof v.event === "string" && Object.hasOwn(v, "payload")
      && v.event !== "input" && (client ? isClientEvent : isServerEvent)(v.event, v.payload);
    case "ping":
    case "leave": return client && only(v, "type");
    case "pong": return !client && only(v, "type");
    default: return false;
  }
}

function decode(bytes: Uint8Array, client: boolean) {
  try {
    if (!(bytes instanceof Uint8Array) || bytes.length > (client ? OFFICE_CLIENT_FRAME_BYTES : OFFICE_SERVER_FRAME_BYTES)
        || bytes[0] !== OFFICE_PROTOCOL_VERSION) return null;
    if (bytes[1] === OFFICE_KIND.json) {
      const frame: unknown = JSON.parse(strictUtf8.decode(bytes.subarray(2)));
      return validControl(frame, client) ? frame : null;
    }
    if (client && bytes[1] === OFFICE_KIND.input) return readInput(bytes);
    if (!client && (bytes[1] === OFFICE_KIND.full || bytes[1] === OFFICE_KIND.patch)) return readState(bytes);
  } catch { /* Malformed input is local to this connection. */ }
  return null;
}

function encodeJson(frame: ClientFrame | ServerControl, client: boolean) {
  const body = JSON.stringify(frame, (_key, value) => {
    if (typeof value === "number" && !Number.isFinite(value)) throw new RangeError("Non-finite office number");
    return value;
  });
  const json = utf8.encode(body);
  if (json.length + 2 > (client ? OFFICE_CLIENT_FRAME_BYTES : OFFICE_SERVER_FRAME_BYTES)
      || !validControl(JSON.parse(body), client)) throw new RangeError("Invalid office frame");
  const bytes = new Uint8Array(json.length + 2);
  bytes.set([OFFICE_PROTOCOL_VERSION, OFFICE_KIND.json]);
  bytes.set(json, 2);
  return bytes;
}

export function encodeClientFrame(frame: ClientFrame): Uint8Array {
  return frame.type === "event" && frame.event === "input" ? encodeInput(frame.payload) : encodeJson(frame, true);
}
export function encodeServerFrame(frame: ServerFrame): Uint8Array {
  return frame.type === "full" || frame.type === "patch" ? encodeState(frame) : encodeJson(frame as ServerControl, false);
}
export function decodeClientFrame(bytes: Uint8Array) { return decode(bytes, true) as ClientFrame | null; }
export function decodeServerFrame(bytes: Uint8Array) { return decode(bytes, false) as ServerFrame | null; }
