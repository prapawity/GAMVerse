import assert from "node:assert/strict";
import test from "node:test";
import { decodeClientFrame, decodeServerFrame, encodeClientFrame, encodeServerFrame, type ClientFrame, type ServerFrame } from "@gammyverse/shared/officeProtocol";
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

test("canonical offered seats survive the client's sit request and matching v1 answers finish its wait", () => {
  for (const result of [
    { status: "arrived" },
    { status: "unreachable", reason: "seat-taken" },
    { status: "blocked", reason: "seat-taken" },
    { status: "unreachable", reason: "no-space" },
    { status: "unreachable", reason: "busy" },
    { status: "cancelled" },
  ] as const) {
    const tracker = new JourneyTracker();
    const frames: ClientFrame[] = [];
    let released = 0;
    const commands = createJourneyCommands(tracker, {
      room: () => ({ send: (event, payload) => { frames.push({ type: "event", event, payload }); } }),
      letGoOfKeys: () => { released++; },
    }, () => {});
    const seatId = "bench::seat:2";
    const offer = { type: "event", event: "seat-offer", payload: { seatId, lie: false } } satisfies ServerFrame;
    assert.deepEqual(decodeServerFrame(encodeServerFrame(offer)), offer);
    assert.equal(commands.sit(seatId), true);
    assert.equal(released, 1);
    const request = decodeClientFrame(encodeClientFrame(frames[0]!));
    assert.ok(request?.type === "event" && request.event === "sit");
    const payload = request.payload as { seatId: string; requestId: string };
    assert.equal(payload.seatId, seatId);
    assert.match(payload.requestId, /^[a-zA-Z0-9_-]+$/);
    assert.equal(tracker.view.news?.kind, "searching");
    const answer = (payload: object) => {
      const frame = decodeServerFrame(encodeServerFrame({ type: "event", event: "auto-move-status", payload }));
      assert.ok(frame?.type === "event");
      return tracker.receive(frame.payload);
    };
    assert.equal(answer({ ...result, aim: "seat", requestId: "older-seat-request" }), false);
    assert.equal(tracker.view.active, true);
    assert.equal(answer({ status: "started", aim: "seat", destination: { x: 4, z: 5 }, lastMoveSeq: 0, requestId: payload.requestId }), true);
    assert.equal(tracker.view.news?.kind, "walking");
    assert.equal(answer({ ...result, aim: "seat", requestId: payload.requestId }), true);
    assert.equal(tracker.view.active, false, "every final seat answer ends the client's wait");
  }
});
