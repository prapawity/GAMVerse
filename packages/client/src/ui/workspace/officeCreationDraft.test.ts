import assert from "node:assert/strict";
import test from "node:test";
import { newOfficeMap } from "./newOfficeMap";
import { OfficeCreationDraft, tenTeamOfficeChoice } from "./officeCreationDraft";
const inputs = { kind: "village" as const, people: 140, teamNames: Array.from({ length: 10 }, (_, index) => `Team ${index + 1}`), language: "en" as const };
test("preview generation is independent of typing names and submits the latest names using its original seed", () => {
  let calls = 0;
  const draft = new OfficeCreationDraft(7, options => { calls++; return newOfficeMap(options); });
  const preview = draft.preview(inputs);
  const edited = { ...inputs, teamNames: ["ฝ่ายขาย", ...inputs.teamNames.slice(1)] };
  for (let at = 1; at <= 5; at++) draft.preview({ ...edited, teamNames: [edited.teamNames[0]!.slice(0, at), ...edited.teamNames.slice(1)] });
  assert.equal(calls, 1, "typing cannot repeatedly generate thousands of props");
  const submitted = draft.submit(edited);
  assert.equal(calls, 2);
  assert.deepEqual(submitted.props, preview.props);
  assert.deepEqual(submitted.walls, preview.walls);
  assert.deepEqual(submitted.zones.map(({ x, z, width, depth }) => ({ x, z, width, depth })), preview.zones.map(({ x, z, width, depth }) => ({ x, z, width, depth })));
  assert.ok(submitted.zones.some(zone => zone.name.includes("ฝ่ายขาย")));
  assert.equal(draft.submit(edited), submitted, "unchanged submit reuses the exact preview draft");
});
test("the shortcut describes a reversible choice and never creates an office", () => {
  assert.deepEqual(tenTeamOfficeChoice(), { kind: "village", people: 140, teams: 10 });
});
