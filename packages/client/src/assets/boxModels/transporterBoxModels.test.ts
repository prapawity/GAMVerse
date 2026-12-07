import assert from "node:assert/strict";
import test from "node:test";
import { KENNEY_VEHICLE_IDS, TRANSPORTERS, VEHICLE_MODEL_LENGTH_M } from "@gammyverse/shared";
import { TRANSPORTER_BOX_MODELS } from "./transporterBoxModels";

test("every vehicle id is a transporter with its own distinct model", () => {
  assert.deepEqual([...KENNEY_VEHICLE_IDS].sort(), TRANSPORTERS.map((t) => t.id).sort());
  const looks = new Set([...TRANSPORTER_BOX_MODELS.values()].map((boxes) => JSON.stringify(boxes)));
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
