import assert from "node:assert/strict";
import test from "node:test";
import { KENNEY_VEHICLE_IDS, TRANSPORTERS, VEHICLE_MODEL_LENGTH_M } from "@gammyverse/shared";
import { TRANSPORTER_BOX_MODELS } from "./transporterBoxModels";

test("every vehicle id is a transporter with its own distinct model", () => {
  assert.deepEqual([...KENNEY_VEHICLE_IDS].sort(), TRANSPORTERS.map((t) => t.id).sort());
  const looks = new Set(TRANSPORTERS.map(t => JSON.stringify(TRANSPORTER_BOX_MODELS.get(t.id))));
  assert.equal(looks.size, TRANSPORTERS.length, "no two transporters share a model");
});

test("transporters fit the drive footprint: about the drive length and their catalog width", () => {
  for (const t of TRANSPORTERS) {
    const boxes = TRANSPORTER_BOX_MODELS.get(t.id)!;
    const zMax = Math.max(...boxes.map(([, , z, , , d]) => Math.abs(z) + d / 2));
    const xMax = Math.max(...boxes.map(([x, , , w]) => Math.abs(x) + w / 2));
    assert.ok(zMax <= VEHICLE_MODEL_LENGTH_M / 2 + 0.2, `${t.id} length ${zMax * 2}`);
    assert.ok(xMax <= t.widthM / 2 + 0.15, `${t.id} width ${xMax * 2}`);
  }
});

test("new cars, bikes and aircraft keep distinct silhouettes without their paint colours", () => {
  const powered=TRANSPORTERS.filter(t => !t.id.startsWith("mount-"));
  assert.equal(powered.length,15);
  const shapes=new Set(powered.map(t => JSON.stringify(TRANSPORTER_BOX_MODELS.get(t.id)!.map(box => box.slice(0,6)))));
  assert.equal(shapes.size,15,"paint changes alone must not create a new vehicle");
});

test("open rides show their driver and enclosed aircraft keep the pilot below overhead parts", async () => {
  const {creatureRiderHeightM,creatureDriverVisible,isAnimatedTransporter}=await import("../../world/vehicles/creatureRider");
  for(const item of TRANSPORTERS.filter(t => t.id.startsWith("car-")||t.id.startsWith("bike-"))) {
    assert.ok(creatureRiderHeightM(item.id)>0 && creatureRiderHeightM(item.id)<.4,item.id);
    assert.equal(creatureDriverVisible(item.id),true);
  }
  for (const id of ["aircraft-airship", "aircraft-helicopter", "aircraft-biplane"]) {
    assert.equal(creatureDriverVisible(id), false);
    assert.equal(isAnimatedTransporter(id), true, "hidden pilots must not disable flight animation");
  }
});

test("aerial transporters have distinct hovering aircraft models", () => {
  const ids = ["transport-airplane", "transport-helicopter", "transport-shuttle", "transport-starfighter", "transport-airship"];
  for (const id of ids) {
    const boxes = TRANSPORTER_BOX_MODELS.get(id);
    assert.ok(boxes, `${id} has an authored model`);
    assert.ok(Math.min(...boxes.map(box => box[1])) >= 0.2, `${id} visibly floats above the ground`);
  }
  const airplane = TRANSPORTER_BOX_MODELS.get("transport-airplane")!;
  assert.ok(airplane.some(box => box[3] >= 1.6 && box[4] <= 0.1), "airplane has broad thin wings");
  const helicopter = TRANSPORTER_BOX_MODELS.get("transport-helicopter")!;
  assert.ok(helicopter.some(box => box[7] === 5 && box[3] >= 1.6), "helicopter has a spinning main rotor");
});


test("aircraft use the normal model loader at authored hover height", async () => {
  const { boxModelFor, createBoxModelObject } = await import("./boxModels");
  const { Box3 } = await import("three");
  for (const id of ["transport-airplane", "transport-helicopter", "transport-shuttle", "transport-starfighter", "transport-airship"]) {
    assert.equal(boxModelFor(id), id);
    const object = createBoxModelObject(id);
    assert.equal(object.userData.realScale, true, `${id} keeps its authored altitude when mounted`);
    const bounds = new Box3().setFromObject(object);
    assert.ok(bounds.min.y > 0.2, `${id} remains visibly above ground`);
  }
});

test("creature mounts show a seated rider above the saddle", async () => {
  const { creatureRiderHeightM, creatureDriverVisible } = await import("../../world/vehicles/creatureRider");
  const { boxModelFor, createBoxModelObject } = await import("./boxModels");
  assert.equal(creatureRiderHeightM("car-sedan"), 0);
  assert.equal(creatureDriverVisible("mount-horse"), true);
  const creatures = TRANSPORTERS.filter(t => t.id.startsWith("mount-"));
  assert.equal(creatures.length, 25);
  for (const item of creatures) {
    const boxes = TRANSPORTER_BOX_MODELS.get(item.id)!;
    assert.ok(boxes.length >= 20, item.id + " has sculpted details");
    assert.ok(boxes.some(b => b[6] === "#e3bd62"), item.id + " has a saddle");
    assert.ok(creatureRiderHeightM(item.id) > .5);
    assert.equal(boxModelFor(item.id), item.id, "both renderers use the creature model");
    assert.equal(createBoxModelObject(item.id).userData.realScale, true);
  }
});
