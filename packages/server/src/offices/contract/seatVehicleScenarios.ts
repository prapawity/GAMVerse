import assert from "node:assert/strict";
import { roomPropSeatReference, type JourneyStatus, type SeatOffer } from "@gammyverse/shared";
import { observe, type Connection, type Office, type Person } from "./connection.js";

const INPUT_INTERVAL_MS = 100;
const SAMPLE_INTERVAL_MS = 12;
const SEAT_ID = roomPropSeatReference("seat", 0);
type Scenario = (name: string, run: (office: Office) => Promise<void>) => void;

function person(line: Connection, label: string, accept: (value: Person) => boolean, id = line.id) {
  return observe(label, () => {
    const value = line.person(id);
    return value && accept(value) ? value : undefined;
  });
}
function finish(line: Connection, requestId: string) {
  return line.message<JourneyStatus>("auto-move-status", value => value.requestId === requestId && value.status !== "started");
}
async function sit(line: Connection, requestId: string) {
  line.send("sit", { seatId: SEAT_ID, requestId });
  assert.equal((await finish(line, requestId)).status, "arrived");
  await person(line, "seat occupied", value => value.sittingPropId === SEAT_ID);
}
async function enter(line: Connection) {
  line.send("vehicle-interact", { propId: "car" });
  const status = await line.message<{ status: string; vehicleId: string }>("vehicle-interact-status");
  assert.equal(status.status, "entered");
  await person(line, "vehicle entered", value => value.vehicleId === status.vehicleId && value.vehiclePropId === "car");
  return status.vehicleId;
}
async function driveWest(line: Connection, endX: number) {
  let moveSeq = 1;
  const input = () => line.send("input", { x: -1, z: 0, moveSeq: moveSeq++ });
  input();
  const timer = setInterval(input, INPUT_INTERVAL_MS);
  try { await person(line, "vehicle drives west", value => value.x <= endX && value.vehiclePropX === value.x); }
  finally {
    clearInterval(timer);
    line.send("input", { x: 0, z: 0, moveSeq: moveSeq++ });
  }
  const stopped = await person(line, "driver releases key", value => value.lastMoveSeq === moveSeq - 1);
  return { x: stopped.x, z: stopped.z, rotation: stopped.rotation };
}

/** The same commands and observations exercise Colyseus, office-v1 and Rust. */
export function seatVehicleScenarios(scenario: Scenario) {
  scenario("removing an occupied seat and car exits the driver before the furniture patch", async office => {
    const driver = await office.join("edit_driver", { x: -2.5, z: -10 });
    const seated = await office.join("edit_seated", { x: -2, z: 12 });
    await enter(driver);
    await sit(seated, "edit-sit");
    const start = driver.receivedEvents().length;
    await office.clearFurniture();
    const patch = await driver.message<{ removed: string[] }>("props-changed");
    assert.deepEqual(patch.removed.sort(), ["car", "seat"]);
    const events = driver.receivedEvents().slice(start);
    assert.ok(events.indexOf("vehicle-exited") >= 0 && events.indexOf("vehicle-exited") < events.indexOf("props-changed"));
    for (const observer of [seated, driver]) {
      await person(observer, "old seat cleared", p => !p.sittingPropId, seated.id);
      await person(observer, "driver detached", p => !p.vehicleId && !p.vehiclePropId, driver.id);
    }
  });

  scenario("a wall edit during a drive keeps the driver and updates the observer's world", async office => {
    const driver = await office.join("wall_driver", { x: -2.5, z: -10 });
    const observer = await office.join("wall_observer", { x: -7, z: -15 });
    const vehicle = await enter(driver);
    const before = await person(observer, "driving before map edit", p => p.vehicleId === vehicle, driver.id);
    const version = before.worldVersion;
    const x = before.x;
    let moveSeq = 1;
    const press = () => driver.send("input", { x: -1, z: 0, moveSeq: moveSeq++ });
    const moving = setInterval(press, INPUT_INTERVAL_MS);
    try {
      press();
      await person(observer, "driver moving", p => p.x < x, driver.id);
      await office.addWall();
      await observer.message<{ configVersion: number }>("office-map", m => m.configVersion === 2);
      const after = await person(observer, "observer sees the update", p => p.worldVersion !== version, driver.id);
      assert.equal(after.vehicleId, vehicle);
      const at = after.x;
      await person(observer, "driver still moving", p => p.x < at && p.vehiclePropX === p.x, driver.id);
    } finally {
      clearInterval(moving);
      driver.send("input", { x: 0, z: 0, moveSeq });
    }
  });

  scenario("two people want the same seat and exactly one sits", async office => {
    const left = await office.join("seat_left", { x: -2, z: 12 });
    const right = await office.join("seat_right", { x: 2, z: 12 });
    left.send("sit", { seatId: SEAT_ID, requestId: "left-seat" });
    right.send("sit", { seatId: SEAT_ID, requestId: "right-seat" });
    const outcomes = await Promise.all([finish(left, "left-seat"), finish(right, "right-seat")]);
    assert.deepEqual(outcomes.map(value => value.status).sort(), ["arrived", "unreachable"]);
    const refused = outcomes.find(value => value.status === "unreachable")!;
    assert.deepEqual([refused.aim, refused.reason], ["seat", "seat-taken"]);
    await observe("exactly one seated person", () =>
      [left.person(), right.person()].filter(value => value?.sittingPropId === SEAT_ID).length === 1 || undefined);
  });

  scenario("sit from afar walks to the seat and sits", async office => {
    const walker = await office.join("far_seat_walker", { x: -14, z: 12 });
    walker.send("sit", { seatId: SEAT_ID, requestId: "far-seat" });
    const started = await walker.message<JourneyStatus>("auto-move-status", value => value.requestId === "far-seat" && value.status === "started");
    assert.equal(started.aim, "seat");
    await person(walker, "approaching seat without sitting early", value => value.x > -13 && value.x < -2 && !value.sittingPropId);
    assert.equal((await finish(walker, "far-seat")).status, "arrived");
    const seated = await person(walker, "arrived on seat", value => value.sittingPropId === SEAT_ID);
    assert.ok(Math.hypot(seated.x, seated.z - 10) < 3);
  });

  scenario("a seat taken while somebody approaches refuses the late sitter", async office => {
    const walker = await office.join("late_seat_walker", { x: -18, z: 12 });
    const first = await office.join("first_seat_sitter", { x: 0, z: 12 });
    walker.send("sit", { seatId: SEAT_ID, requestId: "late-seat" });
    await walker.message<JourneyStatus>("auto-move-status", value => value.requestId === "late-seat" && value.status === "started");
    await sit(first, "first-seat");
    const refused = await finish(walker, "late-seat");
    assert.deepEqual([refused.status, refused.aim, refused.reason], ["unreachable", "seat", "seat-taken"]);
    assert.equal(walker.person()!.sittingPropId, "");
    assert.equal(first.person()!.sittingPropId, SEAT_ID);
  });

  scenario("a seat offer is withdrawn on sitting and moving releases the seat", async office => {
    const sitter = await office.join("offered_sitter", { x: 0, z: 11 });
    const next = await office.join("next_sitter", { x: 2, z: 12 });
    // A zero input arms the stationary simulation path used by the browser.
    sitter.send("input", { x: 0, z: 0 });
    const offer = await sitter.message<SeatOffer>("seat-offer", value => value !== null);
    assert.equal(offer!.seatId, SEAT_ID);
    await sit(sitter, "offered-seat");
    assert.equal(await sitter.message<SeatOffer>("seat-offer", value => value === null), null);
    sitter.send("input", { x: -1, z: 0, moveSeq: 1 });
    await person(sitter, "walking stands up", value => value.lastMoveSeq === 1 && !value.sittingPropId);
    await sit(next, "released-seat");
  });

  scenario("a parked vehicle blocks a walker and a route goes around it", async office => {
    const driver = await office.join("parked_driver", { x: -2.5, z: -10 });
    await enter(driver);
    const driven = await driveWest(driver, -7);
    driver.send("vehicle", "");
    await driver.message("vehicle-exited");
    const parked = await person(driver, "vehicle parked", value => !value.vehicleId && value.vehiclePropId === "car");
    assert.deepEqual([parked.vehiclePropX, parked.vehiclePropZ, parked.vehiclePropRotation], [driven.x, driven.z, driven.rotation]);
    assert.ok(Math.hypot(parked.x - driven.x, parked.z - driven.z) > 0.4, "exit steps away from the parked footprint");
    const walker = await office.join("parked_walker", { x: driven.x - 3, z: driven.z });
    for (let moveSeq = 1; moveSeq <= 20; moveSeq++) {
      walker.send("input", { x: 1, z: 0, moveSeq });
      const blocked = await person(walker, "walker input acknowledged", value => value.lastMoveSeq === moveSeq);
      assert.ok(blocked.x < driven.x - 0.2, "walker must remain outside the vehicle");
    }
    assert.ok(walker.person()!.x > driven.x - 3, "walker reached the vehicle's western edge");
    walker.send("input", { x: 0, z: 0, moveSeq: 21 });
    let detourM = 0;
    const sample = () => { detourM = Math.max(detourM, Math.abs(walker.person()!.z - driven.z)); };
    const timer = setInterval(sample, SAMPLE_INTERVAL_MS);
    try {
      walker.send("auto-move", { x: driven.x + 4, z: driven.z, requestId: "around-vehicle" });
      assert.equal((await finish(walker, "around-vehicle")).status, "arrived");
      sample();
    } finally { clearInterval(timer); }
    assert.ok(detourM > 0.4, `route detour was ${detourM} m`);
    await person(walker, "beyond parked vehicle", value => value.x > driven.x + 3.5);
    assert.equal(driver.person()!.vehiclePropX, driven.x);
  });

  scenario("a driver who drops and returns keeps the vehicle and stops driving until new input", async office => {
    const driver = await office.join("returning_driver", { x: -2.5, z: -10 });
    const witness = await office.join("returning_driver_witness", { x: -14, z: -14 });
    const vehicleId = await enter(driver);
    await driveWest(driver, -6);
    driver.send("input", { x: -1, z: 0, moveSeq: 100 });
    await person(witness, "driver moving before drop", value => value.lastMoveSeq === 100, driver.id);
    const originalId = driver.id;
    await driver.dropAndReturn();
    assert.equal(driver.id, originalId);
    const returned = await person(driver, "same driver returns mounted", value => value.vehicleId === vehicleId && value.vehiclePropId === "car" && value.presence === "online");
    const stopped = { x: returned.x, z: returned.z };
    witness.send("auto-move", { x: -4, z: -14, requestId: "driver-return-clock" });
    assert.equal((await finish(witness, "driver-return-clock")).status, "arrived");
    assert.deepEqual([driver.person()!.x, driver.person()!.z], [stopped.x, stopped.z]);
    assert.deepEqual([driver.person()!.vehiclePropX, driver.person()!.vehiclePropZ], [stopped.x, stopped.z]);
    driver.send("input", { x: -1, z: 0, moveSeq: 101 });
    await person(witness, "returned driver can drive again", value => value.lastMoveSeq === 101 && value.x < stopped.x, driver.id);
  });

  scenario("taking over a driver's session releases the vehicle and resets its map pose", async office => {
    const driver = await office.join("replaced_driver", { x: -2.5, z: -10 });
    const nextRider = await office.join("next_vehicle_rider", { x: 2, z: -10 });
    await enter(driver);
    const driven = await driveWest(driver, -7);
    const replacement = await office.join("replaced_driver");
    assert.equal((await driver.closed()).code, 4011);
    assert.equal(replacement.person(driver.id), undefined);
    const onFoot = replacement.person()!;
    assert.deepEqual([onFoot.vehicleId, onFoot.vehicleMode, onFoot.vehiclePropId, onFoot.sittingPropId], ["", "", "", ""]);
    assert.ok(Math.hypot(onFoot.x - driven.x, onFoot.z - driven.z) < 0.1);
    await enter(nextRider);
    nextRider.send("input", { x: 0, z: 0, moveSeq: 1 });
    const mounted = await person(nextRider, "new rider supplies the live pose", value => value.vehiclePropX === value.x && value.vehiclePropZ === value.z);
    assert.deepEqual([mounted.vehiclePropX, mounted.vehiclePropZ], [2, -10]);
  });

  scenario("a second person cannot enter an occupied vehicle", async office => {
    const driver = await office.join("occupied_driver", { x: -2.5, z: -10 });
    const other = await office.join("occupied_vehicle_other", { x: 2, z: -10 });
    const vehicleId = await enter(driver);
    other.send("vehicle-interact", { propId: "car" });
    assert.deepEqual(await other.message("vehicle-interact-status"), { status: "occupied" });
    assert.deepEqual([other.person()!.vehicleId, other.person()!.vehiclePropId], ["", ""]);
    assert.equal(driver.person()!.vehicleId, vehicleId);
    driver.send("input", { x: -1, z: 0, moveSeq: 1 });
    await person(other, "occupied vehicle remains drivable by its owner", value => value.lastMoveSeq === 1 && value.x < -2.5, driver.id);
  });
}
