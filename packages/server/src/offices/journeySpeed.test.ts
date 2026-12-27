import assert from "node:assert/strict";
import test from "node:test";
import { journeySpeedMps, routeLengthM } from "./journeySpeed.js";

const USUAL_MPS = 6.3;
test("a short way is walked at the usual speed, a long one faster, and none too fast to be seen", () => {
  assert.equal(journeySpeedMps(USUAL_MPS, 20), USUAL_MPS);
  assert.ok(journeySpeedMps(USUAL_MPS, 80) > USUAL_MPS);
  assert.equal(80 / journeySpeedMps(USUAL_MPS, 80), 8, "a way of 80 m takes eight seconds");
  assert.equal(journeySpeedMps(USUAL_MPS, 5_000), USUAL_MPS * 2.5);
});
test("the length of a way counts every corner from where the person stands", () => {
  assert.equal(routeLengthM({ x: 0, z: 0 }, [{ x: 3, z: 4 }, { x: 3, z: 10 }]), 11);
  assert.equal(routeLengthM({ x: 0, z: 0 }, []), 0);
});

test("automatic chair choice counts accepted bends and keeps vehicles and visits unchanged", async () => {
  const { PlayerState } = await import("@gammyverse/shared");
  const { createJourneyRoute, AUTO_CHAIR_ROUTE_MIN_M } = await import("./journeyRoute.js");
  for (const kind of ["place", "desk", "seat", "person", "room"] as const) {
    const player = new PlayerState();
    player.x = 0; player.z = 0;
    const aim = kind === "place" ? { kind, at: { x: 0, z: 0 } } : kind === "seat" ? { kind, seatId: "seat" } : kind === "person" ? { kind, sessionId: "bob" } : { kind, zoneId: "room" };
    const points = [{ x: 6, z: 0 }, { x: 6, z: 6 }, { x: 0, z: 6 }];
    const route = createJourneyRoute(player, points, 4.2, aim);
    assert.equal(AUTO_CHAIR_ROUTE_MIN_M, 12);
    assert.equal(player.rollingChair, ["place", "desk", "seat"].includes(kind));
    assert.ok(Math.abs(route.speedMps - (player.rollingChair ? 12.6 : 6.3)) < 1e-9);
    player.vehicleId = "car";
    const driving = createJourneyRoute(player, points, 4.2, aim);
    assert.equal(player.rollingChair, false);
    assert.equal(driving.speedMps, 21);
  }
});
