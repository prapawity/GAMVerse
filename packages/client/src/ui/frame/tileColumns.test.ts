import assert from "node:assert/strict";
import test from "node:test";
import { tileColumns } from "./tileColumns";

test("a long English word gets a wider tile, so that it is never broken inside", () => {
  assert.equal(tileColumns(["Desk", "Programmer's desk"], true), 2);
  assert.equal(tileColumns(["Desk with two screens", "โต๊ะโปรแกรมเมอร์และนักออกแบบ"], true), 3);
  assert.equal(tileColumns(["Desk"], false), 2);
});
