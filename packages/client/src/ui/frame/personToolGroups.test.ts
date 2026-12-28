import assert from "node:assert/strict";
import test from "node:test";
import { personToolGroups } from "./personToolGroups";
test("online tools preserve navigation, desk, meeting, announcement and current session media", () => {
  assert.deepEqual(personToolGroups({ state: "free", hasDesk: true }, { mic: true, camera: true }, true, true), {
    navigation: ["follow", "desk", "map"], contact: ["meet", "speak"], media: ["large", "mic", "camera", "share"],
  });
});
test("offline selection retains assigned desk only and cannot invite, follow or locate someone offline", () => {
  assert.deepEqual(personToolGroups({ state: "off", hasDesk: true }, undefined, false, true), { navigation: ["desk"], contact: [], media: [] });
  assert.deepEqual(personToolGroups({ state: "off" }, undefined, false, false), { navigation: [], contact: [], media: [] });
});
test("busy and meeting states suppress room invitation while announcement and session controls keep existing gates", () => {
  for (const state of ["busy", "meeting"] as const) {
    const restricted = personToolGroups({ state }, { mic: false, camera: false }, false, false);
    assert.deepEqual(restricted, { navigation: ["follow", "map"], contact: [], media: [] });
    assert.deepEqual(personToolGroups({ state }, { mic: false, camera: false }, true, true).contact, ["speak"]);
    assert.deepEqual(personToolGroups({ state }, { mic: false, camera: false }, true, true).media, ["share"]);
  }
});
