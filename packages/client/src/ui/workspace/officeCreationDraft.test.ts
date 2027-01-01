import assert from "node:assert/strict";
import test from "node:test";
import { newOfficeMap } from "./newOfficeMap";
import { OfficeCreationDraft, tenTeamOfficeChoice } from "./officeCreationDraft";
const inputs = { kind: "village" as const, people: 140, teamNames: Array.from({ length: 10 }, (_, index) => `Team ${index + 1}`), language: "en" as const };
test("sports switches rebuild the cached preview and the submitted draft uses that same layout", () => {
  const draft = new OfficeCreationDraft(7);
  const small = { ...inputs, people: 14, teamNames: ["One"] };
  const enabled = draft.preview(small);
  assert.ok(enabled.props.some(prop => prop.asset === "activity-kart"));
  const disabled = { ...small, disabledActivityAssets: ["activity-kart"] };
  const next = draft.preview(disabled);
  assert.notEqual(next, enabled);
  assert.equal(next.props.some(prop => prop.asset === "activity-kart"), false);
  assert.ok(next.props.some(prop => prop.asset === "activity-football"));
  assert.equal(draft.submit(disabled), next);
});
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

test("changing a paired team size or count rebuilds the preview and submits the same positions", () => {
  let calls = 0;
  const draft = new OfficeCreationDraft(7, options => { calls++; return newOfficeMap(options); });
  const first = { ...inputs, people: 14, teamNames: ["Sales"] };
  const before = draft.preview(first);
  for (const changed of [{ ...first, people: 30 }, { ...first, people: 60, teamNames: ["Sales", "Design"] }]) {
    const preview = draft.preview(changed);
    assert.notDeepEqual(preview.dimensions, before.dimensions);
    assert.equal(draft.submit(changed), preview);
    assert.equal(preview.zones.filter(zone => zone.kind === "private").length, changed.people);
  }
  assert.equal(calls, 3);
});
