import assert from "node:assert/strict";
import test from "node:test";
import { mayRunOffice, officeNumbers, pageCount, SEARCH_FROM_OFFICES, showsSearch } from "./lobbyRules";

test("the search comes with a long list and stays while somebody uses it", () => {
  assert.deepEqual([showsSearch(null, ""), showsSearch(SEARCH_FROM_OFFICES - 1, ""), showsSearch(SEARCH_FROM_OFFICES, ""), showsSearch(0, "ga")], [false, false, true, true]);
});
test("an office shows its number only when another one has the same name", () => {
  const numbers = officeNumbers([{ id: "aaaaaaaa-1", name: "Garden" }, { id: "bbbbbbbb-2", name: "garden " }, { id: "cccccccc-3", name: "Bank" }]);
  assert.deepEqual([...numbers], [["aaaaaaaa-1", "aaaaaaaa"], ["bbbbbbbb-2", "bbbbbbbb"]]);
});
test("members enter; owners, admins and the people who look after the system also run the office", () => {
  assert.deepEqual((["owner", "admin", "maintainer", "user"] as const).map(mayRunOffice), [true, true, true, false]);
});
test("a list always has a first page", () => { assert.deepEqual([null, 0, 12, 13].map(pageCount), [1, 1, 1, 2]); });
