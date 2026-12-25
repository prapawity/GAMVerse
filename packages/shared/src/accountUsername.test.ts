import assert from "node:assert/strict";
import test from "node:test";
import { DISPLAY_NAME_MAX_CHARACTERS, normalizeAccountUsername, normalizeDisplayName, similarUsernames, suggestUsername } from "./accountUsername.js";

test("account and DM usernames share canonical trimmed lowercase identity", () => {
  assert.equal(
    normalizeAccountUsername("  AlIce.Test_123  "),
    "alice.test_123",
  );
  for (const invalid of [
    undefined,
    null,
    123,
    "a",
    "x".repeat(25),
    "alice/bob",
    "alice bob",
    "Álice",
  ]) {
    assert.equal(normalizeAccountUsername(invalid), null);
  }
});

test("the name others see may be written in any language", () => {
  assert.equal(normalizeDisplayName("  สมศรี ใจดี "), "สมศรี ใจดี");
  assert.equal(normalizeDisplayName("Somsri Jaidee"), "Somsri Jaidee");
  for (const empty of [undefined, null, "", "   "]) assert.equal(normalizeDisplayName(empty), null);
  for (const refused of [5, "a\nb", "ก".repeat(DISPLAY_NAME_MAX_CHARACTERS + 1)]) assert.equal(normalizeDisplayName(refused), undefined);
});

test("a sign-in name is suggested when the name has Latin letters", () => {
  assert.equal(suggestUsername("Somsri Jaidee"), "somsri.jaidee");
  assert.equal(suggestUsername("  José   Ñu "), "jose.nu");
  assert.equal(suggestUsername("Maria-Magdalena Wolfeschlegelstein"), "maria.magdalena.wolfesch");
  assert.equal(suggestUsername("สมศรี ใจดี"), null);
  assert.equal(suggestUsername("Jo"), null);
});

test("names close to a taken one stay within the rules", () => {
  assert.deepEqual(similarUsernames("somsri", 3), ["somsri2", "somsri3", "somsri4"]);
  const longest = similarUsernames("x".repeat(24), 9);
  assert.equal(longest.every((name) => normalizeAccountUsername(name) === name), true);
  assert.equal(new Set(longest).size, 9);
});
