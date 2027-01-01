import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  OFFICE_CLIENT_FRAME_BYTES, OFFICE_SERVER_FRAME_BYTES, OFFICE_CLOSE, OFFICE_FIELDS, OFFICE_JOIN_REFUSAL, OFFICE_KIND, OFFICE_MAX_PEOPLE,
  OFFICE_PROTOCOL_VERSION, OFFICE_RETURN_REFUSAL, RECONNECTION_SEAT_TIMEOUT_SECONDS,
  decodeClientFrame, decodeServerFrame, encodeClientFrame, encodeServerFrame,
  type ClientFrame, type OfficePerson, type ServerFrame,
} from "../src/officeProtocol/index.js";
import { clientEventExamples, serverEventExamples } from "../src/officeProtocol/events.examples.js";

export const PROTOCOL_FILE = new URL("../../../rust/office-protocol.json", import.meta.url);
const officeId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const seat = { roomId: "room_1", sessionId: "person_1", ticket: "example_only_1" };
const detail = {
  hasDetailedPosition: true, x: 1 / 3, z: -5.75, rotation: Math.PI, vehiclePropX: 1,
  vehiclePropZ: -2, vehiclePropRotation: 0, lastMoveSeq: 4294967295,
};
const marker = {
  hasDetailedPosition: false, markerX: 0, markerZ: -5.5, markerRotation: 3, worldVersion: 255,
  displayName: "Alice 🌻", username: "alice", characterId: "character-male-a", petId: "", vehicleId: "",
  vehicleMode: "", vehiclePropId: "", sittingPropId: "", dancing: false, handRaised: true, weaponId: "",
  status: "available", presence: "online", microphoneEnabled: false, cameraEnabled: false, screenShareEnabled: false,
  isMaintainer: false, customStatusText: "Coffee", customStatusEmoji: "☕", customStatusExpiresAtMs: 1700000000500,
  rollingChair: false, gestureId: "", gestureStartedAtMs: 1700000000000.5, handThingId: "", ridingHorse: false,
} satisfies Partial<OfficePerson>;

export const stateExamples: ServerFrame[] = [
  { type: "full", changes: [{ op: "add", sessionId: seat.sessionId, slot: 0, fields: { ...marker, ...detail } }],
    spotlight: { epoch: "first", usernames: [["alice", true]] } },
  { type: "patch", changes: [{ op: "update", slot: 0, fields: { x: 2.25, rotation: -1, lastMoveSeq: 1 } },
    { op: "add", slot: 256, sessionId: "person_2", fields: { ...marker, username: "bob", displayName: "Bob" } }] },
  { type: "patch", changes: [{ op: "update", slot: 256, fields: detail }] },
  { type: "patch", changes: [{ op: "update", slot: 256, fields: { hasDetailedPosition: false, markerZ: 15 } }] },
  { type: "patch", changes: [{ op: "remove", slot: 256 }], spotlight: { epoch: "second", usernames: [] } },
];

type Direction = "client" | "server";
type Example = { direction: Direction; name: string; hex: string; decoded: ClientFrame | ServerFrame | null };

export function officeProtocolCorpus() {
  const examples: Example[] = [];
  function add(direction: Direction, name: string, bytes: Uint8Array, reject = false) {
    const decoded = direction === "client" ? decodeClientFrame(bytes) : decodeServerFrame(bytes);
    if ((decoded === null) !== reject) throw new Error("Unexpected verdict for " + name);
    examples.push({ direction, name, hex: Buffer.from(bytes).toString("hex"), decoded });
  }
  const client = (frame: ClientFrame, name: string = frame.type) => add("client", name, encodeClientFrame(frame));
  const server = (frame: ServerFrame, name: string = frame.type) => add("server", name, encodeServerFrame(frame));
  client({ type: "join", options: { officeId, tab: "office_tab", lastPosition: { x: 1.5, z: -1 }, mapByHttp: true, comeback: true } });
  server({ type: "joined", ...seat });
  for (const frame of stateExamples) server(frame);
  client({ type: "ping" });
  server({ type: "pong" });
  client({ type: "return", ...seat });
  server({ type: "joined", ...seat, ticket: "example_only_2" }, "returned");
  client({ type: "leave" });
  server({ type: "error", code: 4002, message: "The office line closed." });
  for (const [reason, code] of Object.entries({ ...OFFICE_JOIN_REFUSAL, expired: OFFICE_RETURN_REFUSAL })) {
    const messages: Record<string, string> = {
      signIn: "Authentication required. Please sign in.", access: "You need an invitation to join this office.",
      openElsewhere: "This office is open in another tab or on another device.", full: "This office is full (150 people).",
      tooMany: "Too many tries to enter the office. Wait a minute.", starting: "The office is still starting. Please try again.",
      expired: "This session can no longer return. Join the office again.",
    };
    server({ type: "refused", code, message: messages[reason]! }, reason);
  }
  for (const [event, payload] of Object.entries(clientEventExamples)) client({ type: "event", event, payload }, event);
  client({ type: "event", event: "activity-command", payload: { propId: "court", action: "block" } }, "basketball block");
  client({ type: "event", event: "activity-command", payload: { propId: "court", action: "hit" } }, "badminton hit");
  client({ type: "event", event: "activity-command", payload: { propId: "court", action: "smash" } }, "badminton smash");
  server({ type: "event", event: "activity-state", payload: { serverTimeMs:1000, activities:[{propId:"court",kind:"badminton",phase:"playing",startedAtMs:1000,players:[],badminton:{shuttle:{position:{x:0,y:1,z:4},velocity:{x:0,y:0,z:0},atMs:1000},scores:{blue:0,orange:0},servingTeam:"blue",serveReadyAtMs:1000,rally:false,actions:{}}}] } }, "badminton shuttle");
  client({ type: "event", event: "auto-move", payload: { x: 1, z: 2, doubleClick: false, requestId: "request_1" } }, "auto-move single click");
  client({ type: "event", event: "auto-move", payload: { x: 1, z: 2 } }, "auto-move legacy");
  for (const [event, payload] of Object.entries(serverEventExamples)) server({ type: "event", event, payload }, event);
  const json = (s: string) => Uint8Array.of(OFFICE_PROTOCOL_VERSION, OFFICE_KIND.json, ...new TextEncoder().encode(s));
  const wrongVersion = encodeClientFrame({ type: "ping" });
  wrongVersion[0] = 255;
  add("client", "wrong version", wrongVersion, true);
  const oversized = new Uint8Array(OFFICE_CLIENT_FRAME_BYTES + 1).fill(32);
  oversized.set(encodeClientFrame({ type: "ping" }));
  add("client", "oversized", oversized, true);
  const infiniteInput = encodeClientFrame({ type: "event", event: "input", payload: { x: 0, z: 1 } });
  new DataView(infiniteInput.buffer).setFloat64(3, Infinity, true);
  add("client", "infinite movement", infiniteInput, true);
  add("client", "unknown event", json('{"type":"event","event":"invented","payload":null}'), true);
  add("client", "wrong type", json('{"type":"event","event":"auto-move","payload":{"x":"1","z":0}}'), true);
  add("client", "wrong doubleClick type", json('{"type":"event","event":"auto-move","payload":{"x":1,"z":0,"doubleClick":"true"}}'), true);
  add("client", "nonfinite", json('{"type":"event","event":"auto-move","payload":{"x":1e400,"z":0}}'), true);
  add("client", "wrong direction", encodeServerFrame({ type: "pong" }), true);
  add("server", "bad utf8", Uint8Array.of(OFFICE_PROTOCOL_VERSION, OFFICE_KIND.json, 255), true);
  add("server", "truncated", encodeServerFrame(stateExamples[0]!).slice(0, -1), true);
  add("server", "too many people", Uint8Array.of(OFFICE_PROTOCOL_VERSION, OFFICE_KIND.full, 255, 255), true);
  const nan = encodeServerFrame({ type: "patch", changes: [{ op: "update", slot: 0, fields: { x: 0 } }] });
  const fullUpdate = nan.slice();
  fullUpdate[1] = OFFICE_KIND.full;
  fullUpdate[fullUpdate.length - 1] = 1;
  add("server", "update in full", Uint8Array.of(...fullUpdate, 0, 0, 0, 0), true);
  new DataView(nan.buffer).setUint32(7, 0x7fc00000, true);
  add("server", "NaN", nan, true);
  return JSON.stringify({
    version: OFFICE_PROTOCOL_VERSION, kinds: OFFICE_KIND, fieldsInOrder: Object.entries(OFFICE_FIELDS),
    maxPeople: OFFICE_MAX_PEOPLE, maxClientBytes: OFFICE_CLIENT_FRAME_BYTES, maxServerBytes: OFFICE_SERVER_FRAME_BYTES,
    closeCodes: OFFICE_CLOSE, returnWindowSeconds: RECONNECTION_SEAT_TIMEOUT_SECONDS, examples,
  }, null, 2) + "\n";
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(PROTOCOL_FILE, officeProtocolCorpus());
}
