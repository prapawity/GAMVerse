import assert from "node:assert/strict";
import test from "node:test";
import { toolPages, type Tool } from "./toolPages";

const one = (tool: string): Tool<string> => ({ cells: 1, tool }), pair = (tool: string): Tool<string> => ({ cells: 2, tool });
test("no page is higher than the room, and nothing is lost", () => {
  assert.deepEqual(toolPages([one("a"), one("b"), one("c")], 6), [["a", "b", "c"]]);
  assert.deepEqual(toolPages([pair("loud"), one("a"), one("b"), one("c"), one("d")], 6), [["loud", "a", "b", "c"], ["d"]]);
  assert.deepEqual(toolPages([one("a"), pair("loud"), one("b"), one("c")], 6), [["a", "loud", "b"], ["c"]], "the gap before a pair counts");
  assert.deepEqual(toolPages([], 6), [[]]);
});
