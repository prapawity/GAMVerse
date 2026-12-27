import assert from "node:assert/strict";
import test from "node:test";
import { officeTeamPage } from "./officeTeamNames";
test("ten editable names page six and four without losing original indices or edits", () => {
  const names = Array.from({ length: 10 }, (_, i) => `Saved ${i}`), label = (i: number) => `Team ${i + 1}`;
  assert.deepEqual(officeTeamPage(names, "", 0, label).rows.map(row => row.index), [0, 1, 2, 3, 4, 5]);
  names[7] = "ฝ่ายขาย";
  assert.deepEqual(officeTeamPage(names, "", 1, label).rows.map(row => row.index), [6, 7, 8, 9]);
  assert.equal(officeTeamPage(names, "", 0, label).rows[0]?.name, "Saved 0");
  assert.equal(officeTeamPage(names, "ขาย", 1, label).rows[0]?.index, 7);
  assert.equal(officeTeamPage(names, "Team 10", 1, label).rows[0]?.index, 9);
  assert.equal(officeTeamPage(names, "unknown", 1, label).shown, 0);
  assert.equal(officeTeamPage(names, "old search", 0, label, 7).rows[0]?.name, "ฝ่ายขาย", "editing a filtered name keeps its field mounted");
});
