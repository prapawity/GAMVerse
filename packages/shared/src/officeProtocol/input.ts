import type { MovementInput } from "../inputDelivery.js";
import { OFFICE_KIND, OFFICE_PROTOCOL_VERSION } from "./constants.js";
import { isClientEvent } from "./events.js";

// Kind 4: flags:u8, x:f64, z:f64, optional moveSeq:u32, optional facingYaw:f64, little-endian.
// Keep the original binary64 intent up to the authoritative simulation. Only published poses round to f32.
const SPRINT_PRESENT = 1, SPRINT_TRUE = 2, SEQUENCE = 4, FACING = 8;
const BASE_BYTES = 19, SEQUENCE_BYTES = 4, FACING_BYTES = 8;
function length(flags: number) {
  return BASE_BYTES + (flags & SEQUENCE ? SEQUENCE_BYTES : 0) + (flags & FACING ? FACING_BYTES : 0);
}

export function encodeInput(payload: unknown) {
  if (!isClientEvent("input", payload)) throw new RangeError("Invalid office input");
  const { x, z, sprint, moveSeq, facingYaw } = payload as MovementInput;
  const flags = (sprint === undefined ? 0 : SPRINT_PRESENT) | (sprint ? SPRINT_TRUE : 0)
    | (moveSeq === undefined ? 0 : SEQUENCE) | (facingYaw === undefined ? 0 : FACING);
  const bytes = new Uint8Array(length(flags));
  bytes.set([OFFICE_PROTOCOL_VERSION, OFFICE_KIND.input, flags]);
  const view = new DataView(bytes.buffer);
  view.setFloat64(3, x, true);
  view.setFloat64(11, z, true);
  if (moveSeq !== undefined) view.setUint32(BASE_BYTES, moveSeq, true);
  if (facingYaw !== undefined) view.setFloat64(bytes.length - FACING_BYTES, facingYaw, true);
  return bytes;
}

export function readInput(bytes: Uint8Array) {
  const flags = bytes[2]!;
  if (flags > 15 || ((flags & SPRINT_TRUE) && !(flags & SPRINT_PRESENT)) || bytes.length !== length(flags)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const payload: MovementInput = { x: view.getFloat64(3, true), z: view.getFloat64(11, true) };
  if (flags & SPRINT_PRESENT) payload.sprint = !!(flags & SPRINT_TRUE);
  if (flags & SEQUENCE) payload.moveSeq = view.getUint32(BASE_BYTES, true);
  if (flags & FACING) payload.facingYaw = view.getFloat64(bytes.length - FACING_BYTES, true);
  return isClientEvent("input", payload) ? { type: "event", event: "input", payload } as const : null;
}
