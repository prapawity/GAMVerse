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
function office(map = layout()) {
  const movement = new ManualMovement(),
    sent: MovementInput[] = [];
  movement.reset("me");
  movement.available(true);
  const room = {
    connection: { isOpen: true },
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
  h.room.connection.isOpen = false;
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

test("irregular rendering replays the acknowledged anchor up to the next sent intent and resolves release only once", () => {
  for (const lagMs of [175, 350]) {
    const h = office(),
      speedMps = 6.3,
      stopAtMs = 1200;
    let nextSendAtMs = 0;
    for (let nowMs = 0; nowMs <= 1050; nowMs += 150) {
      for (; nextSendAtMs <= nowMs; nextSendAtMs += 50)
        h.send(forward, nextSendAtMs);
      const knownAtMs = Math.max(0, nowMs - lagMs * 2);
      const ack =
        h.sent.filter((input) => input.moveSeq).map((input) => input.moveSeq!)[
          Math.floor(knownAtMs / 50)
        ] ?? 0;
      h.news((knownAtMs * speedMps) / 1000, ack);
      h.draw(nowMs);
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
    assert.ok(
      Math.abs(endpoint - (stopAtMs * speedMps) / 1000) < 0.35,
      `${lagMs}ms: ${endpoint}`,
    );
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
  const turned = h.draw(110);
  assert.ok(turned.z > 0);
  assert.ok(turned.x >= right - 0.4);
  h.send({ x: 0, z: 0, facingYaw: Math.PI }, 120);
  const stopSeq = h.sent.at(-1)!.moveSeq!;
  h.news(turned.x, stopSeq);
  assert.equal(h.draw(130).manualMoving, false);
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
    h.news(end + 0.2, seq);
    for (let ms = 750; ms < 2200; ms += intervalMs) {
      const seen = h.draw(ms);
      frames.update(new Map([["me", seen]]), "me", 0.05);
      assert.equal(
        frames.players.get("me")?.visual.motion,
        "idle",
        `${intervalMs}ms frame at ${ms}`,
      );
    }
    assert.ok(Math.abs(frames.players.get("me")!.x - end - 0.2) < 0.001);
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


test("combined chair replay uses confirmed server mode, ignores sprint, and preserves gestures through an immediate stop", () => {
  const walk = office(), legacyShift = office(), chair = office();
  Object.assign(chair.people().get("me")!, { rollingChair: true });
  walk.send(forward, 0);
  legacyShift.send({ ...forward, sprint: true }, 0);
  chair.send(forward, 0);
  const walkingX = walk.draw(100).x;
  assert.ok(walkingX > 0);
  assert.equal(legacyShift.draw(100).x, walkingX, "a legacy sprint flag cannot change replay speed");
  assert.ok(Math.abs(chair.draw(100).x - walkingX * 2) < 1e-9, "only the server chair state doubles travel");
  chair.send(stop, 120);
  const stopped = chair.draw(150);
  assert.equal(stopped.manualMoving, false);
  const person = { ...stopped, rollingChair: true, handThingId: "coffee", gestureId: "wave", gestureLocalStartedAtMs: 0 };
  const players = new Map([["me", person]]);
  const shown = new PersonSignalFrames<typeof person>().frame(players, 150);
  const frames = new Map2dPlayerFrames();
  frames.update(shown, "me", 0.05);
  assert.equal(frames.players.get("me")?.visual.motion, "seated");
  assert.equal(shown.get("me")?.thing, "coffee");
  assert.equal(shown.get("me")?.gesture?.id, "wave");
  assert.equal(chair.draw(300).x, stopped.x, "late walking states cannot restart chair movement after release");
  assert.equal(chair.people().get("me")?.x, 0, "presentation never changes the authoritative snapshot");
});

test("manual takeover of an active automatic chair predicts walking until its first command ACK, without changing the live chair pose", () => {
  const walking = office(), automatic = office(), manualChair = office();
  Object.assign(automatic.people().get("me")!, { rollingChair: true });
  Object.assign(manualChair.people().get("me")!, { rollingChair: true });
  automatic.movement.journeyStarted({ status: "started", lastMoveSeq: 0, destination: { x: 20, z: 0 } });
  for (const h of [walking, automatic, manualChair]) {
    h.send(forward, 0);
    h.send(forward, 60);
  }
  assert.equal(automatic.draw(100).x, walking.draw(100).x);
  assert.equal(manualChair.draw(100).x, walking.draw(100).x * 2);
  assert.equal((automatic.draw(100) as { rollingChair?: boolean }).rollingChair, true, "the server still owns the visible seated state");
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
  assert.equal(automaticDistance, chairDistance, "the takeover ACK restores confirmed manual-chair speed for the next press");
  assert.ok(Math.abs(automaticDistance - footDistance * 2) < 1e-9);
});

test("a finished automatic journey or a new session cannot turn an idle manual chair into foot prediction", () => {
  for (const finish of ["arrived", "cancelled", "blocked", "unreachable", "reset"] as const) {
    const h = office(), chair = office();
    h.movement.journeyStarted({ status: "started", lastMoveSeq: 0, destination: { x: 20, z: 0 } });
    if (finish === "reset") h.movement.reset("me");
    else h.movement.journeyStarted({ status: finish, destination: { x: 20, z: 0 } });
    for (const one of [h, chair]) {
      Object.assign(one.people().get("me")!, { rollingChair: true });
      one.send(forward, 0);
    }
    assert.equal(h.draw(100).x, chair.draw(100).x, finish);
  }
});
