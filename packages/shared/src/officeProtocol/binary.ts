import {
  OFFICE_KIND, OFFICE_MAX_FIELD_BYTES, OFFICE_MAX_ID_BYTES, OFFICE_MAX_PEOPLE, OFFICE_PROTOCOL_VERSION,
  OFFICE_SERVER_FRAME_BYTES,
} from "./constants.js";
import { FIELD_NAMES, OFFICE_FIELDS, validFields, type OfficePerson, type StateChange, type StateFrame } from "./state.js";

const utf8 = new TextEncoder();
const strictUtf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const ADD = 0x4000, REMOVE = 0x8000, SLOT_MASK = 0x3fff;
const HOT_FIELDS = 7, EXTENDED = 0x80;
const INITIAL_BYTES = 2048;

function check(ok: boolean): asserts ok {
  if (!ok) throw new RangeError("Invalid office state");
}

class Writer {
  private data = new DataView(new ArrayBuffer(INITIAL_BYTES));
  private offset = 0;
  private reserve(count: number) {
    const at = this.offset;
    this.offset += count;
    check(this.offset <= OFFICE_SERVER_FRAME_BYTES);
    if (this.offset > this.data.byteLength) {
      const bytes = new Uint8Array(Math.max(this.offset, this.data.byteLength * 2));
      bytes.set(new Uint8Array(this.data.buffer));
      this.data = new DataView(bytes.buffer);
    }
    return at;
  }
  finish() { return new Uint8Array(this.data.buffer, 0, this.offset); }
  u8(n: number) { const at = this.reserve(1); this.data.setUint8(at, n); }
  u16(n: number) { const at = this.reserve(2); this.data.setUint16(at, n, true); }
  u32(n: number) { const at = this.reserve(4); this.data.setUint32(at, n, true); }
  str(value: string, limit = OFFICE_MAX_FIELD_BYTES) {
    check(typeof value === "string");
    const bytes = utf8.encode(value);
    check(bytes.length <= limit);
    this.u16(bytes.length);
    const at = this.reserve(bytes.length);
    new Uint8Array(this.data.buffer, at, bytes.length).set(bytes);
  }
  bool(v: boolean) { check(typeof v === "boolean"); this.u8(Number(v)); }
  field(name: keyof OfficePerson, value: unknown) {
    const kind = OFFICE_FIELDS[name];
    if (kind === "str") { this.str(value as string); return; }
    if (kind === "bool") { this.bool(value as boolean); return; }
    check(typeof value === "number" && Number.isFinite(value));
    if (kind === "f32") {
      check(Number.isFinite(Math.fround(value)));
      const at = this.reserve(4);
      this.data.setFloat32(at, value, true);
    } else if (kind === "f64") {
      const at = this.reserve(8);
      this.data.setFloat64(at, value, true);
    } else {
      check(Number.isInteger(value) && value >= 0 && value <= (kind === "u8" ? 255 : 0xffffffff));
      if (kind === "u8") this.u8(value); else this.u32(value);
    }
  }
}

class Reader {
  private readonly data: DataView;
  offset = 2;
  constructor(private readonly bytes: Uint8Array) {
    this.data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  u8() { return this.data.getUint8(this.offset++); }
  u16() { this.offset += 2; return this.data.getUint16(this.offset - 2, true); }
  u32() { this.offset += 4; return this.data.getUint32(this.offset - 4, true); }
  bool() { const n = this.u8(); check(n <= 1); return n === 1; }
  str(limit = OFFICE_MAX_FIELD_BYTES) {
    const length = this.u16(), at = this.offset;
    this.offset += length;
    check(length <= limit && this.offset <= this.bytes.length);
    return strictUtf8.decode(this.bytes.subarray(at, this.offset));
  }
  field(name: keyof OfficePerson) {
    const kind = OFFICE_FIELDS[name];
    switch (kind) {
      case "str": return this.str();
      case "bool": return this.bool();
      case "u8": return this.u8();
      case "u32": return this.u32();
      default: {
        const at = this.offset;
        this.offset += kind === "f32" ? 4 : 8;
        const n = kind === "f32" ? this.data.getFloat32(at, true) : this.data.getFloat64(at, true);
        check(Number.isFinite(n));
        return n;
      }
    }
  }
}

// A slot may be removed then reused once in the same patch. Removals precede all other records.
function records(full: boolean, count: number) {
  check(count <= OFFICE_MAX_PEOPLE * (full ? 1 : 2));
  const removed = new Set<number>(), written = new Set<number>(), ids = new Set<string>();
  return (change: StateChange) => {
    const { slot, op } = change;
    check(Number.isInteger(slot) && slot >= 0 && slot < OFFICE_MAX_PEOPLE && !written.has(slot));
    if (op === "remove") {
      check(!full && !written.size && !removed.has(slot));
      removed.add(slot);
      return;
    }
    if (op === "add") {
      check(!!change.sessionId && !ids.has(change.sessionId));
      ids.add(change.sessionId);
    } else check(!full && !removed.has(slot));
    written.add(slot);
    check(validFields(op, change.fields));
  };
}

/**
 * Header [version, full=2|patch=3, count:u16]. Each record starts with slot:u16,
 * high bits 00 update, 01 add (+sessionId:str), 10 remove (ends here).
 * Mask:u8 selects fields 0..6. Bit 7 appends a u32 mask for fields 7..36.
 * Values follow in field order. Tail: replaceSpotlight:bool, if true epoch:str,
 * count:u16, repeated [username:str, active:bool]. Full requires replacement.
 */
export function encodeState(frame: StateFrame) {
  const out = new Writer();
  const accept = records(frame.type === "full", frame.changes.length);
  out.u8(OFFICE_PROTOCOL_VERSION);
  out.u8(OFFICE_KIND[frame.type]);
  out.u16(frame.changes.length);
  for (const change of frame.changes) {
    accept(change);
    if (change.op === "remove") { out.u16(REMOVE | change.slot); continue; }
    out.u16((change.op === "add" ? ADD : 0) | change.slot);
    if (change.op === "add") out.str(change.sessionId, OFFICE_MAX_ID_BYTES);
    let low = 0, high = 0;
    for (const key of Object.keys(change.fields)) {
      const i = FIELD_NAMES.indexOf(key as keyof OfficePerson);
      check(i >= 0);
      if (i < HOT_FIELDS) low |= 1 << i; else high |= 1 << (i - HOT_FIELDS);
    }
    out.u8(low | (high ? EXTENDED : 0));
    if (high) out.u32(high);
    for (let i = 0; i < (high ? FIELD_NAMES.length : HOT_FIELDS); i++) {
      if (!((i < HOT_FIELDS ? low : high) & (1 << (i < HOT_FIELDS ? i : i - HOT_FIELDS)))) continue;
      const key = FIELD_NAMES[i]!;
      out.field(key, change.fields[key]);
    }
  }
  check(frame.type !== "full" || !!frame.spotlight);
  out.bool(!!frame.spotlight);
  if (frame.spotlight) {
    out.str(frame.spotlight.epoch);
    const names = new Set<string>();
    check(frame.spotlight.usernames.length <= OFFICE_MAX_PEOPLE);
    out.u16(frame.spotlight.usernames.length);
    for (const [name, active] of frame.spotlight.usernames) {
      check(!!name && !names.has(name));
      names.add(name);
      out.str(name, OFFICE_MAX_ID_BYTES);
      out.bool(active);
    }
  }
  return out.finish();
}

/** Internal reader. The public decoder converts every failure, including truncation, to null. */
export function readState(bytes: Uint8Array): StateFrame {
  const input = new Reader(bytes);
  const full = bytes[1] === OFFICE_KIND.full;
  const count = input.u16(), accept = records(full, count);
  const changes: StateChange[] = [];
  for (let n = 0; n < count; n++) {
    const word = input.u16(), slot = word & SLOT_MASK;
    check((word & ~SLOT_MASK) !== (ADD | REMOVE));
    if (word & REMOVE) changes.push({ op: "remove", slot });
    else {
      const sessionId = word & ADD ? input.str(OFFICE_MAX_ID_BYTES) : undefined;
      const low = input.u8(), high = low & EXTENDED ? input.u32() : 0;
      check(!(low & EXTENDED) || (high > 0 && high < 2 ** (FIELD_NAMES.length - HOT_FIELDS)));
      const fields: Partial<OfficePerson> = {};
      for (let i = 0; i < (high ? FIELD_NAMES.length : HOT_FIELDS); i++) {
        if (!((i < HOT_FIELDS ? low : high) & (1 << (i < HOT_FIELDS ? i : i - HOT_FIELDS)))) continue;
        const key = FIELD_NAMES[i]!;
        (fields as Record<string, unknown>)[key] = input.field(key);
      }
      changes.push(sessionId === undefined ? { op: "update", slot, fields } : { op: "add", slot, sessionId, fields });
    }
    accept(changes[n]!);
  }
  const frame: StateFrame = { type: full ? "full" : "patch", changes };
  if (input.bool()) {
    const epoch = input.str(), names = new Map<string, boolean>(), length = input.u16();
    check(length <= OFFICE_MAX_PEOPLE);
    for (let n = 0; n < length; n++) {
      const name = input.str(OFFICE_MAX_ID_BYTES);
      check(!!name && !names.has(name));
      names.set(name, input.bool());
    }
    frame.spotlight = { epoch, usernames: [...names] };
  } else check(!full);
  check(input.offset === bytes.length);
  return frame;
}
