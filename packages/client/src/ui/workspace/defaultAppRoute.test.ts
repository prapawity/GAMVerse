import assert from "node:assert/strict";
import test from "node:test";
import { characterPage, isKnownAppRoute } from "./defaultAppRoute";

test("maintainer workspace links survive direct entry and refresh", () => {
  for (const path of ["/maintainer", "/maintainer/offices", "/maintainer/platform", "/maintainer/diagnostics"]) {
    assert.equal(isKnownAppRoute(path), true, path);
    assert.equal(isKnownAppRoute(`${path}/`), true, path);
  }
  assert.equal(isKnownAppRoute("/maintainer/unknown"), false);
});

test("the Google sign-up route survives direct entry", () => {
  assert.equal(isKnownAppRoute("/signup/google"), true);
  assert.equal(isKnownAppRoute("/signup/other"), false);
});

test("the character page is addressable before and after the first choice", () => {
  assert.ok(isKnownAppRoute("/character"));
  assert.ok(isKnownAppRoute("/character/"));
  assert.equal(isKnownAppRoute("/character/other"), false);
  assert.deepEqual(characterPage("/", false, false), { show: true, openFromHome: true });
  assert.equal(characterPage("/", true, false).show, false);
  assert.ok(characterPage("/character", true, false).show);
  assert.equal(characterPage("/maintainer", false, true).show, false);
  for (const path of ["/join/token", "/office/id", "/meeting/id"]) {
    assert.deepEqual(characterPage(path, false, false), { show: true, openFromHome: false });
    assert.equal(characterPage(path, true, false).show, false);
  }
});
