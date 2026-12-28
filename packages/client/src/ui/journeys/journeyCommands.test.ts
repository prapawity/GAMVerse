import assert from "node:assert/strict";
import test from "node:test";
import { decodeClientFrame, encodeClientFrame, type ClientFrame } from "@gammyverse/shared/officeProtocol";
import { createJourneyCommands } from "./journeyCommands";
import { JourneyTracker } from "./journeyTracker";

function fixture() {
  const frames: ClientFrame[] = [];
  const commands = createJourneyCommands(new JourneyTracker(), {
    room: () => ({ send: (event, payload) => { frames.push({ type: "event", event, payload }); } }),
    letGoOfKeys: () => {},
  }, () => {});
  const roundTrip = (event: string, payload: object, request = true) => {
    assert.equal(frames.length, 1, "the command sends one request");
    const frame = frames.pop()!;
    const wirePayload = frame.type === "event" ? frame.payload as Record<string, unknown> : {};
    if (request) assert.match(wirePayload.requestId as string, /^[a-zA-Z0-9_-]+$/);
    assert.deepEqual(frame, { type: "event", event, payload: { ...payload, ...(request ? { requestId: wirePayload.requestId } : {}) } });
    assert.deepEqual(decodeClientFrame(encodeClientFrame(frame)), frame);
  };
  return { commands, roundTrip };
}

for (const doubleClick of [false, true]) {
  test(`the client's place command survives v1 with doubleClick ${doubleClick}`, () => {
    const { commands, roundTrip } = fixture();
    assert.equal(commands.toPlace({ x: 8, z: 12 }, doubleClick), true);
    roundTrip("auto-move", { x: 8, z: 12, doubleClick });
  });
}

test("a normal place press includes its default speed flag through v1", () => {
  const { commands, roundTrip } = fixture();
  commands.toPlace({ x: 8, z: 12 });
  roundTrip("auto-move", { x: 8, z: 12, doubleClick: false });
});

test("the client's remaining journey commands survive v1 with their request identifiers", () => {
  const { commands, roundTrip } = fixture();
  commands.toPerson("target-session");
  roundTrip("auto-move-to-player", { targetSessionId: "target-session" });
  commands.toRestroom();
  roundTrip("auto-move-to-restroom", {});
  commands.cancelRestroom();
  roundTrip("auto-move-cancel", {}, false);
  const deskId = "00000000-0000-4000-8000-000000000001";
  commands.toDesk(deskId);
  roundTrip("return-to-desk", { deskId });
  commands.sit("chair#0");
  roundTrip("sit", { seatId: "chair#0" });
  commands.stand();
  roundTrip("stand", {}, false);
  commands.stop();
  roundTrip("auto-move-cancel", {}, false);
});
