import assert from "node:assert/strict";
import test from "node:test";
import { isEntryLink, isLinkToken } from "./entryLink.js";

const SHARE_TOKEN = "aB3_-".repeat(9).slice(0, 43);

test("a link token is a long word of letters, numbers, dash and underscore", () => {
  for (const good of ["a".repeat(30), SHARE_TOKEN, "a".repeat(100)]) assert.equal(isLinkToken(good), true, good);
  for (const bad of [undefined, null, 5, ["a".repeat(40)], "", "a".repeat(29), "a".repeat(101), `${"a".repeat(40)}\n`, `${"a".repeat(40)}/`, `${"a".repeat(40)} `, "ก".repeat(40)]) assert.equal(isLinkToken(bad), false, String(bad));
});

test("an invitation link has a known kind, and a link for many has exactly the length of its tokens", () => {
  assert.equal(isEntryLink({ kind: "join", token: "a".repeat(32) }), true);
  assert.equal(isEntryLink({ kind: "join", token: SHARE_TOKEN }), true);
  assert.equal(isEntryLink({ kind: "share", token: SHARE_TOKEN }), true);
  assert.equal(isEntryLink({ kind: "share", token: "a".repeat(32) }), false);
  for (const bad of [null, "join", {}, { kind: "join" }, { token: SHARE_TOKEN }, { kind: "reset", token: SHARE_TOKEN }, { kind: ["join"], token: SHARE_TOKEN }, { kind: "share", token: 5 }]) assert.equal(isEntryLink(bad), false, JSON.stringify(bad));
});
