import { paceManualTarget, replayManualRuns } from "./manualReplay";
import { ManualCollision } from "./manualCollision";
import { PersonSignalFrames } from "./people/personSignals";
import assert from "node:assert/strict";
import test from "node:test";
import {
  readRoomLayout,
  type MovementInput,
  type RoomLayout,
} from "@gammyverse/shared";
import {
  ManualMovement,
  MANUAL_PREDICTION_LIMIT_MS,
  sequenceBefore,
} from "./manualMovement";
import { Map2dPlayerFrames } from "./map2d/map2dPlayerFrames";
import { smoothAvatarPose } from "./map2d/avatarPoseSmoother";
import { decodeClientFrame, encodeClientFrame, type ClientFrame } from "@gammyverse/shared/officeProtocol";
const layout = (part: Partial<RoomLayout> = {}) =>
  readRoomLayout({
    version: 1,
    layout: {
      version: 1,
      props: [],
      zones: [],
      walls: [],
      doors: [],
      dimensions: { width: 100, depth: 100 },
      ...part,
    },
  });
const forward = { x: 1, z: 0, sprint: false },
  stop = { x: 0, z: 0, sprint: false };

test("the client's mount entry, exit and legacy chair actions survive v1 unchanged", () => {
  const movement = new ManualMovement();
  const frames: ClientFrame[] = [];
  const room = { send: (event: string, payload: unknown) => { frames.push({ type: "event", event, payload }); } };
  const requests = [
    ["vehicle-interact", { vehicleId: "mount-horse", propId: "stable-horse" }],
    ["vehicle-interact", { vehicleId: "car-sedan", propId: "parked-car" }],
    ["vehicle-interact", ""],
    ["vehicle", ""],
    ["rollingChair", { seated: true }],
    ["rollingChair", { seated: false }],
    ["rollingChair", { toggle: true }],
  ] as const;
  for (const [event, payload] of requests) {
    movement.action(room, event, payload, 0);
    const expected = { type: "event", event, payload };
    assert.deepEqual(frames.at(-1), expected);
    assert.deepEqual(decodeClientFrame(encodeClientFrame(frames.at(-1)!)), expected);
  }
});

test("driving movement keeps the client's intent, facing and sequence through v1", () => {
  const movement = new ManualMovement();
  const frames: ClientFrame[] = [];
  const room = { isOpen: true, send: (event: string, payload: unknown) => { frames.push({ type: "event", event, payload }); } };
  movement.reset("driver");
  movement.available(true);
  movement.action(room, "vehicle-interact", { vehicleId: "mount-horse", propId: "stable-horse" }, 0);
  movement.send(room, { x: 0.6, z: 0.8, sprint: true, facingYaw: 1.2 }, 50, false);
  movement.send(room, { x: 0, z: 0, sprint: false }, 100, false);
  for (const frame of frames) assert.deepEqual(decodeClientFrame(encodeClientFrame(frame)), frame);
  assert.deepEqual(frames.slice(1), [
    { type: "event", event: "input", payload: { x: 0.6, z: 0.8, sprint: true, facingYaw: 1.2, moveSeq: 1 } },
    { type: "event", event: "input", payload: { x: 0, z: 0, sprint: false, moveSeq: 2 } },
  ]);
});

function office(map = layout()) {
  const movement = new ManualMovement(),
    sent: MovementInput[] = [];
  movement.reset("me");
  movement.available(true);
  const room = {
    isOpen: true,
    send(_event: string, input: unknown) {
      sent.push(input as MovementInput);
    },
  };
  let people = new Map([
    [
      "me",
      {
        x: 0,
        z: 0,
        rotation: 0,
        displayName: "Alice",
        username: "alice",
        lastMoveSeq: 0,
      },
    ],
  ]);
  const draw = (ms: number) => movement.frame(people, "me", map, ms).get("me")!;
  const send = (input: MovementInput, ms: number) =>
    movement.send(room, input, ms, false);
  const news = (x: number, ack: number) => {
    people = new Map([["me", { ...people.get("me")!, x, lastMoveSeq: ack }]]);
  };
  draw(0);
  return { movement, sent, send, draw, news, room, map, people: () => people };
}
test("actual sent intents get ordered sequences, while repeated stops and unsent presses do not enter prediction", () => {
  const h = office();
  h.send(forward, 0);
  h.send(forward, 5);
  assert.equal(h.sent.length, 1);
  assert.equal(h.sent[0]?.moveSeq, 1);
  h.send(stop, 10);
  assert.equal(
    h.sent.at(-1)?.moveSeq,
    2,
    "a stop bypasses the short send interval",
  );
  h.send(stop, 70);
  assert.equal(h.sent.at(-1)?.moveSeq, undefined);
  h.room.isOpen = false;
  h.send(forward, 200);
  assert.equal(h.sent.length, 3);
});
test("key release holds the endpoint through late held snapshots, then converges without walking", () => {
  const h = office(),
    frames = new Map2dPlayerFrames();
  h.send(forward, 0);
  for (let ms = 16; ms <= 400; ms += 16) {
    if (ms % 48 === 0) h.send(forward, ms);
    h.draw(ms);
  }
  let end = h.draw(400).x;
  assert.ok(end > 1);
  h.send(stop, 410);
  const stopSeq = h.sent.at(-1)!.moveSeq!;
  h.news(0.416, 1);
  end = h.draw(416).x;
  for (let ms = 432; ms < 1000; ms += 16) {
    h.news(ms / 1000, 1);
    const seen = h.draw(ms);
    assert.equal(seen.x, end);
    assert.equal(seen.manualMoving, false);
    frames.update(new Map([["me", seen]]), "me", 0.016);
    assert.equal(frames.players.get("me")?.visual.motion, "idle");
  }
  h.news(end + 0.5, stopSeq);
  assert.equal(h.draw(1000).x, end + 0.5);
  for (let ms = 1016; ms < 2000; ms += 16)
    assert.notEqual(h.draw(ms).manualMoving, true);
  assert.ok(Math.abs(h.draw(2000).x - end - 0.5) < 0.003);
});
test("repressing during the stop backlog resumes manual intent without a backward jump", () => {
  const h = office();
  h.send(forward, 0);
  for (let ms = 16; ms <= 300; ms += 16) h.draw(ms);
  h.send(stop, 310);
  const end = h.draw(320).x;
  h.news(0.5, 1);
  h.send(forward, 400);
  const again = h.draw(416);
  assert.equal(again.manualMoving, true);
  assert.ok(again.x >= end);
  assert.ok(h.draw(700).x >= again.x);
});
test("silent prediction is bounded, resets on sessions, and never replaces seats, vehicles or unavailable lines", () => {
  const h = office();
  h.send(forward, 0);
  const far = h.draw(MANUAL_PREDICTION_LIMIT_MS * 2).x;
  assert.ok(far < 15);
  h.movement.available(false);
  assert.equal(h.draw(3000), h.people().get("me"));
  h.movement.available(true);
  h.movement.reset("someone-else");
  assert.equal(h.draw(3100), h.people().get("me"));
  for (const person of [
    { vehicleId: "car" },
    { sittingPropId: "seat" },
    { presence: "away" },
    { hasDetailedPosition: false },
  ]) {
    h.movement.reset("me");
    h.send(forward, 4000);
    const people = new Map([["me", { ...h.people().get("me")!, ...person }]]);
    assert.equal(h.movement.frame(people, "me", h.map, 4200), people);
  }
});
test("predicted paths respect walls and wait at room boundaries until the server enters", () => {
  for (const map of [
    layout({
      walls: [
        {
          id: "wall",
          axis: "vertical",
          x: 2,
          z: 0,
          length: 20,
          thickness: 0.2,
          height: 2.4,
        },
      ],
    }),
    layout({
      zones: [
        {
          id: "room",
          kind: "meeting",
          name: "Room",
          x: 5,
          z: 0,
          width: 6,
          depth: 6,
          color: "#fff",
        },
      ],
    }),
  ]) {
    const h = office(map);
    h.send(forward, 0);
    for (let ms = 16; ms < 1000; ms += 16) assert.ok(h.draw(ms).x < 2.1);
  }
});

test("irregular rendering freezes its last presented endpoint and resolves release only once", () => {
  for (const lagMs of [175, 350]) {
    const h = office(),
      speedMps = 6.3,
      stopAtMs = 1200;
    let nextSendAtMs = 0;
    let lastPresentedX = 0;
    for (let nowMs = 0; nowMs <= 1050; nowMs += 150) {
      for (; nextSendAtMs <= nowMs; nextSendAtMs += 50)
        h.send(forward, nextSendAtMs);
      const knownAtMs = Math.max(0, nowMs - lagMs * 2);
      const ack =
        h.sent.filter((input) => input.moveSeq).map((input) => input.moveSeq!)[
          Math.floor(knownAtMs / 50)
        ] ?? 0;
      h.news((knownAtMs * speedMps) / 1000, ack);
      lastPresentedX = h.draw(nowMs).x;
    }
    for (; nextSendAtMs < stopAtMs; nextSendAtMs += 50)
      h.send(forward, nextSendAtMs);
    h.send(stop, stopAtMs);
    const knownAtMs = 1350 - lagMs * 2;
    const ack = h.sent.filter((input) => input.moveSeq)[
      Math.floor(knownAtMs / 50)
    ]!.moveSeq!;
    h.news((knownAtMs * speedMps) / 1000, ack);
    const endpoint = h.draw(1350).x;
    assert.equal(endpoint, lastPresentedX, "release cannot invent movement during a skipped render interval");
    assert.ok(endpoint <= (stopAtMs * speedMps) / 1000);
    h.news(6, ack);
    assert.equal(h.draw(1400).x, endpoint);
    const stopSeq = h.sent.at(-1)!.moveSeq!;
    h.news((stopAtMs * speedMps) / 1000, stopSeq);
    assert.equal(h.draw(1800).manualMoving, false);
    h.draw(2200);
    assert.equal(
      h.movement.frame(h.people(), "me", h.map, 2300),
      h.people(),
      "settled idle uses the original map",
    );
  }
});
test("healthy snapshots and direction changes use only current sent intent and turn-only input never translates", () => {
  const h = office();
  h.send(forward, 0);
  h.news(0.2, 1);
  const right = h.draw(50).x;
  assert.ok(right >= 0.2 && right < 0.7);
  h.send({ x: 0, z: 1 }, 60);
  const turned = h.draw(126);
  assert.ok(turned.z > 0);
  assert.ok(turned.x >= right - 0.4);
  h.send({ x: 0, z: 0, facingYaw: Math.PI }, 140);
  const stopSeq = h.sent.at(-1)!.moveSeq!;
  h.news(turned.x, stopSeq);
  assert.equal(h.draw(150).manualMoving, false);
});

test("a missing stop acknowledgment times out and idle presentation returns to authority", () => {
  const h = office();
  h.send(forward, 0);
  h.draw(200);
  h.send(stop, 210);
  assert.equal(h.draw(220).manualMoving, false);
  h.draw(210 + MANUAL_PREDICTION_LIMIT_MS + 1);
  h.draw(210 + MANUAL_PREDICTION_LIMIT_MS + 400);
  assert.equal(h.movement.frame(h.people(), "me", h.map, 2200), h.people());
});

test("low render rates cannot revive walking after stop correction metadata expires", () => {
  for (const intervalMs of [120, 150, 180]) {
    const h = office(),
      frames = new Map2dPlayerFrames();
    h.send(forward, 0);
    for (let ms = 0; ms <= 600; ms += intervalMs)
      frames.update(new Map([["me", h.draw(ms)]]), "me", 0.05);
    h.send(stop, 610);
    const seq = h.sent.at(-1)!.moveSeq!;
    frames.update(new Map([["me", h.draw(620)]]), "me", 0.05);
    const end = frames.players.get("me")!.x;
    h.news(end + 0.63, seq);
    for (let ms = 750; ms < 2200; ms += intervalMs) {
      const seen = h.draw(ms);
      frames.update(new Map([["me", seen]]), "me", 0.05);
      assert.equal(
        frames.players.get("me")?.visual.motion,
        "idle",
        `${intervalMs}ms frame at ${ms}`,
      );
    }
    assert.ok(Math.abs(frames.players.get("me")!.x - end - 0.63) < 0.001);
  }
});

test("suspended presentation still stamps a first stop after an actually sent movement", () => {
  const h = office();
  h.movement.available(false);
  h.send(forward, 0);
  h.send(stop, 10);
  assert.equal(h.sent[0]?.moveSeq, 1);
  assert.equal(h.sent[1]?.moveSeq, 2);
  assert.equal(h.movement.frame(h.people(), "me", h.map, 100), h.people());
});

test("a manual press and release before a seat takeover acknowledgment retains its stop and command trail", () => {
  const h = office();
  const seated = new Map([
    ["me", { ...h.people().get("me")!, sittingPropId: "seat" }],
  ]);
  h.movement.frame(seated, "me", h.map, 0);
  h.send(forward, 10);
  h.send(forward, 60);
  h.send(stop, 510);
  assert.equal(
    h.movement.frame(seated, "me", h.map, 600),
    seated,
    "the seat stays authoritative",
  );
  h.news(1, h.sent[0]!.moveSeq!);
  const after = h.draw(710);
  assert.equal(
    after.manualMoving,
    false,
    "the delayed standing snapshot cannot replay a walking animation",
  );
  assert.ok(after.x > 1, "unacknowledged movement before release is retained");
  h.news(2, h.sent[1]!.moveSeq!);
  assert.equal(
    h.draw(800).x,
    after.x,
    "later held snapshots do not move the stop endpoint",
  );
});
test("manual takeover from a route or follow records immediately while a new route after release clears manual presentation", () => {
  for (const event of ["auto-move", "follow-player"]) {
    const h = office();
    h.movement.action(h.room, event, { x: 5, z: 0, targetSessionId: "you" }, 0);
    h.send(stop, 10);
    assert.equal(
      h.movement.frame(h.people(), "me", h.map, 20),
      h.people(),
      "automatic travel is never held by an idle heartbeat",
    );
    h.send(forward, 60);
    h.draw(250);
    h.send(stop, 510);
    const released = h.draw(600);
    assert.equal(released.manualMoving, false);
    h.movement.action(
      h.room,
      event,
      { x: 10, z: 0, targetSessionId: "you" },
      620,
    );
    h.news(3, 0);
    assert.equal(
      h.movement.frame(h.people(), "me", h.map, 700),
      h.people(),
      "a new route is free to move",
    );
  }
});
test("vehicle entry cancels a pending manual stop and driving commands never become walking predictions", () => {
  const h = office();
  h.send(forward, 0);
  h.draw(200);
  h.send(stop, 210);
  h.movement.action(
    h.room,
    "vehicle-interact",
    { vehicleId: "vehicle-test", propId: "car" },
    220,
  );
  h.send(forward, 270);
  assert.equal(
    h.movement.frame(h.people(), "me", h.map, 300),
    h.people(),
    "pending vehicle entry stays authoritative",
  );
  const driving = new Map([
    ["me", { ...h.people().get("me")!, vehicleId: "vehicle-test" }],
  ]);
  h.movement.frame(driving, "me", h.map, 400);
  h.send(forward, 450);
  h.send(stop, 500);
  assert.equal(h.movement.frame(driving, "me", h.map, 600), driving);
});
test("occupied and too-far vehicle replies release the client's pending entry immediately", () => {
  for (const status of ["occupied", "too-far"]) {
    const h = office();
    h.movement.action(h.room, "vehicle-interact", { vehicleId: "mount-horse", propId: "stable-horse" }, 0);
    h.send(forward, 50);
    assert.equal(h.movement.frame(h.people(), "me", h.map, 100), h.people());
    h.movement.vehicleStatus(status);
    h.send(forward, 150);
    assert.equal(h.draw(200).manualMoving, true, "a refusal immediately resumes walking prediction");
    assert.ok(h.draw(250).x > 0, "walking advances after its reserved authoritative tick");
  }
});
test("ghost state is captured per command, passes furniture and still respects walls, including release inside a prop", () => {
  const furniture = layout({
    props: [
      {
        id: "desk",
        asset: "vx-desk-computer-oak",
        width: 2,
        depth: 1,
        x: 2,
        z: 0,
        rotation: 0,
        collision: true,
      },
    ],
  });
  const normal = office(furniture),
    ghost = office(furniture);
  normal.send(forward, 0);
  ghost.movement.action(ghost.room, "ghost-mode", { enabled: true }, 0);
  ghost.send(forward, 0);
  const normalX = normal.draw(350).x,
    ghostX = ghost.draw(350).x;
  assert.ok(ghostX > normalX + 0.2);
  ghost.movement.action(ghost.room, "ghost-mode", { enabled: false }, 360);
  ghost.send(stop, 370);
  const endpoint = ghost.draw(400);
  assert.equal(endpoint.manualMoving, false);
  assert.ok(endpoint.x > normalX + 0.2);
  assert.equal(ghost.draw(500).x, endpoint.x);
  const wall = office(
    layout({
      walls: [
        {
          id: "wall",
          axis: "vertical",
          x: 2,
          z: 0,
          length: 20,
          thickness: 0.2,
          height: 2.4,
        },
      ],
    }),
  );
  wall.movement.action(wall.room, "ghost-mode", { enabled: true }, 0);
  wall.send(forward, 0);
  assert.ok(wall.draw(500).x < 2);
});

test("meet acceptance and a new server-started walk clear a pending stop for both offer participants", () => {
  for (const clear of [
    (h: ReturnType<typeof office>) => h.movement.startTravel(),
    (h: ReturnType<typeof office>) =>
      h.movement.journeyStarted({
        status: "started",
        lastMoveSeq: 2,
        destination: { x: 10, z: 0 },
      }),
  ]) {
    const h = office();
    h.send(forward, 0);
    h.draw(200);
    h.send(stop, 210);
    h.draw(220);
    clear(h);
    h.news(3, 0);
    assert.equal(h.movement.frame(h.people(), "me", h.map, 300), h.people());
  }
});
test("real id-less Meet starts older than the manual takeover cannot revive walking after a short tap", () => {
  const h = office();
  h.send(forward, 0);
  h.draw(100);
  h.send(stop, 120);
  const end = h.draw(130).x;
  for (const status of [
    { status: "started", lastMoveSeq: 0, destination: { x: 10, z: 0 } },
    { status: "started", lastMoveSeq: 0, destination: { x: 11, z: 0 } },
    {
      status: "started",
      lastMoveSeq: 0,
      requestId: "old-auto",
      destination: { x: 10, z: 0 },
    },
  ]) {
    h.movement.journeyStarted(status);
    h.news(0.3, 1);
    assert.equal(h.draw(350).manualMoving, false);
    assert.equal(h.draw(350).x, end);
  }
  h.movement.journeyStarted({
    status: "started",
    lastMoveSeq: 2,
    destination: { x: 10, z: 0 },
  });
  assert.equal(
    h.movement.frame(h.people(), "me", h.map, 400),
    h.people(),
    "a current server route supersedes the old stop",
  );
});
test("the guard follows a new takeover after repressing, and handles mixed-version reports conservatively", () => {
  const h = office();
  h.send(forward, 0);
  h.draw(100);
  h.send(stop, 120);
  h.draw(130);
  h.send(forward, 200);
  h.draw(250);
  h.send(stop, 320);
  const end = h.draw(330).x;
  h.movement.journeyStarted({
    status: "started",
    lastMoveSeq: 2,
    destination: { x: 10, z: 0 },
  });
  assert.equal(h.draw(350).x, end);
  h.movement.journeyStarted({
    status: "started",
    destination: { x: 10, z: 0 },
  });
  assert.equal(
    h.draw(400).manualMoving,
    false,
    "legacy unsequenced starts cannot erase a pending stop",
  );
  h.draw(1600);
  h.draw(2000);
  h.movement.journeyStarted({
    status: "started",
    destination: { x: 10, z: 0 },
  });
  assert.equal(h.movement.frame(h.people(), "me", h.map, 2200), h.people());
});
test("a moving heartbeat cancels a Meet walk started after the first press, while a stop alone does not", () => {
  const h = office();
  h.send(forward, 0);
  h.send(forward, 60);
  h.send(stop, 65);
  assert.deepEqual(h.sent.map(input => input.moveSeq), [1, 2, 3]);
  const end = h.draw(70).x;
  h.movement.journeyStarted({ status: "started", lastMoveSeq: 1, destination: { x: 10, z: 0 } });
  h.news(0.15, 1);
  assert.equal(h.draw(150).manualMoving, false);
  assert.equal(h.draw(150).x, end, "a late start must not clear an already stopped walk");
  h.movement.journeyStarted({ status: "started", lastMoveSeq: 2, destination: { x: 12, z: 0 } });
  assert.equal(h.movement.frame(h.people(), "me", h.map, 210), h.people(), "a stop alone does not cancel a newer route");
});
test("journey ordering handles the initial zero sequence and uint32 rollover", () => {
  assert.equal(sequenceBefore(0, 1), true);
  assert.equal(sequenceBefore(1, 1), false);
  assert.equal(sequenceBefore(1, 2), true);
  assert.equal(sequenceBefore(3, 2), false);
  assert.equal(sequenceBefore(0xffffffff, 1), true);
  assert.equal(sequenceBefore(1, 0xffffffff), false);
});


test("manual input dismounts the horse, honors sprint and preserves gestures through an immediate stop", () => {
  const walk = office(), legacyShift = office(), chair = office();
  Object.assign(chair.people().get("me")!, { ridingHorse: true });
  walk.send(forward, 0);
  legacyShift.send({ ...forward, sprint: true }, 0);
  chair.send(forward, 0);
  const walkingX = walk.draw(100).x;
  assert.ok(walkingX > 0);
  assert.ok(Math.abs(legacyShift.draw(100).x - walkingX * 2) < 1e-9, "sprint matches the shared authoritative multiplier");
  assert.ok(Math.abs(chair.draw(100).x - walkingX) < 1e-9, "manual input starts on-foot even before the dismount ACK");
  chair.send(stop, 120);
  const stopped = chair.draw(150);
  assert.equal(stopped.manualMoving, false);
  const person = { ...stopped, ridingHorse: true, handThingId: "coffee", gestureId: "wave", gestureLocalStartedAtMs: 0 };
  const players = new Map([["me", person]]);
  const shown = new PersonSignalFrames<typeof person>().frame(players, 150);
  const frames = new Map2dPlayerFrames();
  frames.update(shown, "me", 0.05);
  assert.equal(frames.players.get("me")?.visual.motion, "riding");
  assert.equal(shown.get("me")?.thing, "coffee");
  assert.equal(shown.get("me")?.gesture?.id, "wave");
  assert.equal(chair.draw(300).x, stopped.x, "late walking states cannot restart chair movement after release");
  assert.equal(chair.people().get("me")?.x, 0, "presentation never changes the authoritative snapshot");
});


test("a tick already included in an acknowledged position is never replayed into a backward release", () => {
  for (const input of [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }]) {
    const h = office();
    const mapFrames = new Map2dPlayerFrames();
    mapFrames.update(h.people(), "me", 1 / 60);
    let body = { x: 0, z: 0, rotation: 0 };
    const present = (ms: number) => {
      const target = h.draw(ms);
      const previousMap = { ...mapFrames.players.get("me")! };
      const previousBody = body;
      mapFrames.update(new Map([["me", target]]), "me", 1 / 60);
      body = smoothAvatarPose(body, target, 1 / 60, true);
      const mapPose = mapFrames.players.get("me")!;
      assert.ok((mapPose.x - previousMap.x) * input.x + (mapPose.z - previousMap.z) * input.z >= 0, "2D finishes in the travel direction");
      assert.ok((body.x - previousBody.x) * input.x + (body.z - previousBody.z) * input.z >= 0, "3D body and first-person camera finish in the travel direction");
    };
    h.send(input, 0);
    const end = { x: input.x * 0.315, z: input.z * 0.315 };
    Object.assign(h.people().get("me")!, end, { lastMoveSeq: 1 });
    const walking = h.draw(50);
    present(50);
    assert.deepEqual({ x: walking.x, z: walking.z }, end, "the acknowledged server tick is the anchor, not an extra step");
    h.send(stop, 60);
    assert.deepEqual({ x: h.draw(65).x, z: h.draw(65).z }, end);
    present(65);
    Object.assign(h.people().get("me")!, { lastMoveSeq: h.sent.at(-1)!.moveSeq! });
    assert.deepEqual({ x: h.draw(100).x, z: h.draw(100).z }, end);
    for (let ms = 100; ms <= 500; ms += 16) present(ms);
    assert.equal(mapFrames.players.get("me")?.visual.motion, "idle");
    assert.ok(Math.hypot(body.x - end.x, body.z - end.z) < 0.001);
    assert.deepEqual({ x: h.people().get("me")!.x, z: h.people().get("me")!.z }, end);
  }
});

test("release freezes the last presented prediction instead of replaying a fresh endpoint from a stale snapshot", () => {
  const h = office();
  h.send(forward, 0);
  const shown = h.draw(190);
  h.send(stop, 210);
  h.news(0.4, 1);
  assert.equal(h.draw(220).x, shown.x, "release itself must not add another predicted step");
  assert.equal(h.draw(220).manualMoving, false);
});


test("unacknowledged tap prediction reserves a tick so delayed release finishes forward, including a pending horse dismount", () => {
  for (const ridingHorse of [false, true]) {
    for (const durationMs of [22, 57, 68, 277]) {
      const h = office();
      Object.assign(h.people().get("me")!, { ridingHorse });
      const speedMps = 6.3;
      h.send(forward, 0);
      for (let ms = 16; ms < durationMs; ms += 16) {
        if (ms % 48 === 0) h.send(forward, ms);
        h.draw(ms);
      }
      h.send(stop, durationMs);
      const released = h.draw(durationMs + 5);
      // Input can arrive just after a fixed tick. These are the fewest complete
      // ticks before its delayed stop, while no ACK has reached the browser.
      const serverEnd = Math.floor(durationMs / 50) * speedMps * 0.05;
      assert.ok(released.x <= serverEnd + 1e-9, `${durationMs}ms chair=${ridingHorse}: ${released.x} exceeds ${serverEnd}`);
      assert.equal(released.manualMoving, false);
      h.news(serverEnd, h.sent.at(-1)!.moveSeq!);
      assert.ok(h.draw(durationMs + 520).x >= released.x);
    }
  }
  const held = office();
  held.send(forward, 0);
  assert.ok(held.draw(66).x > 0, "a still-held direction responds within one heartbeat plus a frame");
});

test("each independent pending tap retains its reserved tick after a restart", () => {
  for (const ridingHorse of [false, true]) {
    const h = office();
    Object.assign(h.people().get("me")!, { ridingHorse });
    h.send(forward, 0);
    h.draw(80);
    h.send(stop, 90);
    h.draw(100);
    h.send(forward, 200);
    const restarting = h.draw(239);
    h.send(stop, 240);
    const end = h.draw(250);
    const serverEnd = 0.315;
    assert.ok(restarting.x <= serverEnd && end.x <= serverEnd, "a later tap cannot spend the earlier tap's reserve");
    h.news(serverEnd, h.sent.at(-1)!.moveSeq!);
    assert.ok(h.draw(750).x >= end.x);
  }
});

test("irregular pending heartbeats cannot creep beyond a full authoritative wall tick", () => {
  const h = office(layout({ walls: [{ id: "wstop", axis: "vertical", x: 0, z: 0, length: 10, thickness: 0.2, height: 2.4 }] }));
  h.news(-0.375, 0);
  h.draw(0);
  h.send(forward, 1);
  const heartbeatTimes = [51, 117, 165, 260, 316, 417, 467, 566, 618, 716, 816, 916, 1016];
  let command = 0;
  for (let ms = 17; ms < 1077; ms += 16) {
    while ((heartbeatTimes[command] ?? Infinity) <= ms) h.send(forward, heartbeatTimes[command++]!);
    assert.ok(h.draw(ms).x <= -0.375, `wall creep at ${ms}ms`);
  }
  h.send(stop, 1077);
  const end = h.draw(1085).x;
  h.news(-0.375, h.sent.at(-1)!.moveSeq!);
  assert.ok(h.draw(1600).x >= end, "the final wall ACK does not pull backward");
});

test("warm 16ms rendered motion stays steady with 50ms float32 snapshots, including off-center diagonals", () => {
  for (const ridingHorse of [false, true]) for (const diagonal of [false, true]) {
    const h = office(layout({ dimensions: { width: 250, depth: 250 } }));
    const start = diagonal ? { x: 60, z: 45 } : { x: 0, z: 0 };
    const input = diagonal ? { x: Math.cos(0.7), z: Math.sin(0.7) } : forward;
    Object.assign(h.people().get("me")!, start, { ridingHorse });
    const frames = new Map2dPlayerFrames();
    let body = { ...start, rotation: 0 };
    const speedMps = 6.3;
    let nextCommandMs = 0;
    let previousMap = start, previousBody = start;
    const mapSpeeds: number[] = [], bodySpeeds: number[] = [];
    for (let ms = 0; ms <= 1800; ms += 16) {
      while (nextCommandMs <= ms) { h.send(input, nextCommandMs); nextCommandMs += 50; }
      const tick = Math.floor(ms / 50);
      h.news(Math.fround(start.x + tick * speedMps * 0.05 * input.x), h.sent[tick]!.moveSeq!);
      Object.assign(h.people().get("me")!, { z: Math.fround(start.z + tick * speedMps * 0.05 * input.z) });
      const target = h.draw(ms);
      frames.update(new Map([["me", target]]), "me", 0.016);
      body = smoothAvatarPose(body, target, 0.016, true);
      const mapPose = frames.players.get("me")!;
      if (ms >= 600) {
        mapSpeeds.push(((mapPose.x - previousMap.x) * input.x + (mapPose.z - previousMap.z) * input.z) / 0.016);
        bodySpeeds.push(((body.x - previousBody.x) * input.x + (body.z - previousBody.z) * input.z) / 0.016);
      }
      previousMap = { x: mapPose.x, z: mapPose.z };
      previousBody = body;
    }
    for (const speeds of [mapSpeeds, bodySpeeds]) {
      const mean = speeds.reduce((sum, value) => sum + value, 0) / speeds.length;
      const cv = Math.sqrt(speeds.reduce((sum, value) => sum + (value - mean) ** 2, 0) / speeds.length) / mean;
      const change = speeds.slice(1).reduce((sum, value, at) => sum + Math.abs(value - speeds[at]!), 0) / (speeds.length - 1);
      assert.ok(cv < 0.1, `diagonal=${diagonal} held speed CV=${cv}`);
      assert.ok(change < speedMps * 0.1, `held speed variation=${change}`);
      assert.ok(Math.abs(mean - speedMps) < 0.01, "pacing uses real travel speed");
    }
  }
});

test("held pacing never delays a real correction, interrupted frame or room transition", () => {
  const map = layout();
  const world = new ManualCollision().world(map, new Map());
  const own = { x: 0, z: 0 };
  for (const target of [{ x: 5, z: 0 }, { x: -0.315, z: 0 }, { x: 0.315, z: 0.2 }]) {
    assert.equal(paceManualTarget(own, target, forward, false, false, map, world, 16), target);
  }
  const target = { x: 0.315, z: 0 };
  assert.equal(paceManualTarget(own, target, forward, false, false, map, world, 500), target);
  const meetingMap = layout({ zones: [{ id: "meeting", kind: "meeting", name: "Room", x: 2, z: 0, width: 4, depth: 4, color: "#fff" }] });
  const enter = { x: 1, z: 0 };
  assert.equal(paceManualTarget({ x: -0.5, z: 0 }, enter, forward, false, false, meetingMap, world, 16), enter);
});

test("a partial tick never cuts diagonally through the wall's blocked corner", () => {
  const map = layout({ walls: [{ id: "corner", axis: "vertical", x: 0, z: 0, length: 10, thickness: 0.2, height: 2.4 }] });
  const world = new ManualCollision().world(map, new Map());
  const own = { x: -0.375, z: 0 };
  const input = { x: 1, z: 1 };
  const commands = [{ atMs: 0, input, ghost: false }, { atMs: 33, input, ghost: false }, { atMs: 74, input, ghost: false }];
  const partial = replayManualRuns(own, commands, map, world, 99, MANUAL_PREDICTION_LIMIT_MS);
  assert.deepEqual(partial, own, "blocked full-tick probe forbids fractional corner movement");
  const full = replayManualRuns(own, commands, map, world, 149, MANUAL_PREDICTION_LIMIT_MS);
  assert.equal(full.x, own.x);
  assert.ok(full.z > 0);
});


test("continuous turning with 100ms each-way delay keeps advancing and releases toward the final heading", () => {
  const h = office();
  const inputs = Array.from({ length: 33 }, (_, at) => ({ x: Math.cos(at * 0.05), z: Math.sin(at * 0.05) }));
  const server: { x: number; z: number; ack: number }[] = [{ x: 0, z: 0, ack: 0 }];
  for (let tick = 1; tick <= 35; tick++) {
    const previous = server[tick - 1]!;
    const command = tick - 2;
    const input = inputs[command];
    server.push(input ? { x: previous.x + input.x * 0.315, z: previous.z + input.z * 0.315, ack: command + 1 } : previous);
  }
  let nextCommand = 0, advancing = 0, observed = 0;
  let previous = { x: 0, z: 0 };
  for (let ms = 0; ms <= 1600; ms += 16) {
    while (nextCommand * 50 <= ms && nextCommand < inputs.length) {
      h.send(inputs[nextCommand]!, nextCommand * 50);
      nextCommand++;
    }
    const snapshot = server[Math.max(0, Math.floor((ms - 100) / 50))]!;
    h.news(snapshot.x, snapshot.ack);
    Object.assign(h.people().get("me")!, { z: snapshot.z });
    const shown = h.draw(ms);
    const input = inputs[nextCommand - 1]!;
    if (ms >= 600) {
      if ((shown.x - previous.x) * input.x + (shown.z - previous.z) * input.z > 0.001) advancing++;
      observed++;
    }
    previous = shown;
  }
  assert.ok(advancing / observed > 0.9, `continuous turning advanced only ${advancing}/${observed} frames`);
  h.send(stop, 1640);
  const released = h.draw(1650);
  const final = server[34]!;
  h.news(final.x, h.sent.at(-1)!.moveSeq!);
  Object.assign(h.people().get("me")!, { z: final.z });
  const confirmed = h.draw(2200);
  const heading = inputs.at(-1)!;
  assert.ok((confirmed.x - released.x) * heading.x + (confirmed.z - released.z) * heading.z >= 0, "late turn release cannot reverse the new direction");
});

test("analog acceleration and gentle direction changes share one reserve, while sharp reversals keep their own", () => {
  const map = layout();
  const world = new ManualCollision().world(map, new Map());
  const commands = [0.2, 0.4, 0.6, 0.8, 1].map((x, at) => ({ atMs: at * 40, input: { x, z: 0 }, ghost: false }));
  const ramp = replayManualRuns({ x: 0, z: 0 }, commands, map, world, 200, MANUAL_PREDICTION_LIMIT_MS);
  assert.ok(ramp.x > 0.3, "first-person analog ramp must not collapse to zero prediction");
  const reverse = replayManualRuns({ x: 0, z: 0 }, [{ atMs: 0, input: forward, ghost: false }, { atMs: 90, input: { x: -1, z: 0 }, ghost: false }], map, world, 130, MANUAL_PREDICTION_LIMIT_MS);
  assert.ok(reverse.x >= 0 && reverse.x <= 0.315, "a short reversal cannot borrow the outgoing run's reserved tick");
  const roomMap = layout({ zones: [{ id: "meeting", kind: "meeting", name: "Room", x: 5, z: 0, width: 6, depth: 6, color: "#fff" }] });
  const turns = Array.from({ length: 12 }, (_, at) => ({ atMs: at * 40, input: { x: Math.cos(at * 0.01), z: Math.sin(at * 0.01) }, ghost: false }));
  const outside = replayManualRuns({ x: 0, z: 0 }, turns, roomMap, world, 500, MANUAL_PREDICTION_LIMIT_MS);
  assert.ok(outside.x < 2.1, "continuous turn replay still waits at the meeting entrance");
});

test("manual takeover of an active automatic horse predicts walking until its first command ACK, without changing the live chair pose", () => {
  const walking = office(), automatic = office(), manualChair = office();
  Object.assign(automatic.people().get("me")!, { ridingHorse: true });
  Object.assign(manualChair.people().get("me")!, { ridingHorse: true });
  automatic.movement.journeyStarted({ status: "started", lastMoveSeq: 0, destination: { x: 20, z: 0 } });
  for (const h of [walking, automatic, manualChair]) {
    h.send(forward, 0);
    h.send(forward, 60);
  }
  assert.equal(automatic.draw(100).x, walking.draw(100).x);
  assert.equal(manualChair.draw(100).x, walking.draw(100).x);
  assert.equal((automatic.draw(100) as { ridingHorse?: boolean }).ridingHorse, true, "the server still owns the visible seated state");
  automatic.news(0.315, 0);
  walking.news(0.315, 0);
  assert.equal(automatic.draw(150).x, walking.draw(150).x, "an older ACK cannot restore chair prediction");
  // Settle the same acknowledged stop in all histories before measuring a
  // NEW press. This removes old prediction/pacing offsets from the comparison.
  for (const h of [walking, automatic, manualChair]) {
    h.news(0.63, 2);
    h.draw(180);
    h.send(stop, 200);
    h.news(0.63, h.sent.at(-1)!.moveSeq!);
    assert.equal(h.draw(220).x, 0.63);
    h.send(forward, 260);
  }
  const footDistance = walking.draw(340).x - 0.63;
  const automaticDistance = automatic.draw(340).x - 0.63;
  const chairDistance = manualChair.draw(340).x - 0.63;
  assert.ok(footDistance > 0, "the next press really moves");
  assert.equal(automaticDistance, chairDistance, "the takeover ACK restores confirmed manual horse takeover speed for the next press");
  assert.ok(Math.abs(automaticDistance - footDistance) < 1e-9);
});

test("a finished automatic journey or a new session cannot turn an idle stale mounted snapshot into foot prediction", () => {
  for (const finish of ["arrived", "cancelled", "blocked", "unreachable", "reset"] as const) {
    const h = office(), chair = office();
    h.movement.journeyStarted({ status: "started", lastMoveSeq: 0, destination: { x: 20, z: 0 } });
    if (finish === "reset") h.movement.reset("me");
    else h.movement.journeyStarted({ status: finish, destination: { x: 20, z: 0 } });
    for (const one of [h, chair]) {
      Object.assign(one.people().get("me")!, { ridingHorse: true });
      one.send(forward, 0);
    }
    assert.equal(h.draw(100).x, chair.draw(100).x, finish);
  }
});

for (const event of ["return-to-desk", "auto-move"] as const) {
  test(`${event} replacement preserves automatic horse takeover speed before a new started reply`, () => {
    for (const prepare of [false, true]) {
      const automatic = office(), walking = office();
      Object.assign(automatic.people().get("me")!, { ridingHorse: true });
      automatic.movement.journeyStarted({ status: "started", lastMoveSeq: 0, destination: { x: 20, z: 0 } });
      if (prepare) automatic.movement.startTravel();
      automatic.movement.action(automatic.room, event, event === "auto-move" ? { x: 30, z: 0 } : { deskId: "mine" }, 0);
      for (const h of [automatic, walking]) { h.send(forward, 10); h.send(forward, 70); }
      assert.equal(automatic.draw(110).x, walking.draw(110).x, `prepare=${prepare}`);
      assert.equal((automatic.draw(110) as { ridingHorse?: boolean }).ridingHorse, true, "the old seated snapshot stays authoritative");
    }
  });
}

test("standalone travel preparation keeps an active ride's takeover context but never invents one for a stale mounted snapshot", () => {
  const automatic = office(), walking = office(), manualChair = office();
  for (const h of [automatic, manualChair]) Object.assign(h.people().get("me")!, { ridingHorse: true });
  automatic.movement.journeyStarted({ status: "started", lastMoveSeq: 0, destination: { x: 20, z: 0 } });
  for (const h of [automatic, manualChair, walking]) { h.movement.startTravel(); h.send(forward, 10); }
  assert.equal(automatic.draw(110).x, walking.draw(110).x);
  assert.equal(manualChair.draw(110).x, walking.draw(110).x);
});

test("terminal cancellation and reset discard replacement context before genuine manual horse takeover steering", () => {
  for (const end of ["terminal", "reset"] as const) {
    const h = office(), manualChair = office();
    h.movement.journeyStarted({ status: "started", lastMoveSeq: 0, destination: { x: 20, z: 0 } });
    h.movement.action(h.room, "auto-move", { x: 30, z: 0 }, 0);
    if (end === "terminal") h.movement.journeyStarted({ status: "cancelled" });
    else h.movement.reset("me");
    for (const one of [h, manualChair]) { Object.assign(one.people().get("me")!, { ridingHorse: true }); one.send(forward, 10); }
    assert.equal(h.draw(110).x, manualChair.draw(110).x, end);
  }
});


test("replacement also retains automatic provenance during an already unacknowledged foot takeover", () => {
  const automatic = office(), walking = office();
  Object.assign(automatic.people().get("me")!, { ridingHorse: true });
  automatic.movement.journeyStarted({ status: "started", lastMoveSeq: 0, destination: { x: 20, z: 0 } });
  for (const h of [automatic, walking]) {
    h.send(forward, 0);
    h.draw(100);
    h.movement.startTravel();
    h.movement.action(h.room, "auto-move", { x: 30, z: 0 }, 110);
    h.send(forward, 120);
  }
  assert.equal(automatic.draw(220).x, walking.draw(220).x);
});

test("a matching desk lookup refusal before route selection keeps the previous automatic horse ride for manual takeover", () => {
  const automatic = office(), walking = office();
  Object.assign(automatic.people().get("me")!, { ridingHorse: true });
  automatic.movement.journeyStarted({ status: "started", requestId: "old-ride", lastMoveSeq: 0, destination: { x: 20, z: 0 } });
  automatic.movement.startTravel();
  automatic.movement.action(automatic.room, "return-to-desk", { deskId: "mine", requestId: "new-desk" }, 0);
  automatic.movement.journeyStarted({ status: "unreachable", message: "Desk lookup is busy.", requestId: "new-desk" });
  for (const h of [automatic, walking]) h.send(forward, 10);
  assert.equal(automatic.draw(110).x, walking.draw(110).x);
});

test("a real refused replacement clears the old ride regardless of its request ID, while stale mounted snapshots stay manual", () => {
  for (const requestId of ["new-desk", "different-route"]) {
    const h = office(), chair = office();
    h.movement.journeyStarted({ status: "started", requestId: "old-ride", lastMoveSeq: 0 });
    h.movement.action(h.room, "return-to-desk", { deskId: "mine", requestId: "new-desk" }, 0);
    h.movement.journeyStarted({ status: "unreachable", aim: "desk", reason: "in-the-way", requestId });
    for (const one of [h, chair]) { Object.assign(one.people().get("me")!, { ridingHorse: true }); one.send(forward, 10); }
    assert.equal(h.draw(110).x, chair.draw(110).x, requestId);
  }
  const manual = office(), chair = office();
  manual.movement.action(manual.room, "return-to-desk", { deskId: "mine", requestId: "new-desk" }, 0);
  manual.movement.journeyStarted({ status: "unreachable", message: "Desk lookup is busy.", requestId: "new-desk" });
  for (const h of [manual, chair]) { Object.assign(h.people().get("me")!, { ridingHorse: true }); h.send(forward, 10); }
  assert.equal(manual.draw(110).x, chair.draw(110).x);
});
test("changing Shift while holding one direction splits replay runs at the server sprint speed", () => {
  const h = office();
  h.send(forward, 0);
  h.send({ ...forward, sprint: true }, 100);
  const expectedM = .1 * 6.3 + .05 * 6.3 * 2;
  assert.ok(Math.abs(h.draw(200).x - expectedM) < 1e-9);
});
