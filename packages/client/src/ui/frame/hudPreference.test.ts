import assert from "node:assert/strict";
import { test } from "node:test";
import { createHudPreferences } from "./hudPreference";

const refuse = () => { throw new Error("Storage is blocked"); };
const memoryStorage = () => {
  const values = new Map<string, string>();
  return { values, getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
};

test("walking buttons start off and survive a reload independently of the talk list", () => {
  const storage = memoryStorage(), preferences = createHudPreferences(() => storage);
  assert.equal(preferences.read("walkPad"), false);
  preferences.save("walkPad", true);
  preferences.save("talkList", false);
  const reloaded = createHudPreferences(() => storage);
  assert.equal(reloaded.read("walkPad"), true);
  assert.equal(reloaded.read("talkList"), false);
  reloaded.save("walkPad", false);
  assert.equal(createHudPreferences(() => storage).read("walkPad"), false);
});

test("walking buttons work for this page when storage is blocked or full", () => {
  for (const storage of [refuse, () => ({ getItem: refuse, setItem: refuse }), () => ({ getItem: () => "false", setItem: refuse })]) {
    const preferences = createHudPreferences(storage);
    assert.equal(preferences.read("walkPad"), false);
    preferences.save("walkPad", true);
    assert.equal(preferences.read("walkPad"), true);
    preferences.save("walkPad", false);
    assert.equal(preferences.read("walkPad"), false);
  }
});

test("the talk list starts on and remembers either choice after a reload", () => {
  const storage = memoryStorage(), preferences = createHudPreferences(() => storage);
  assert.equal(preferences.read("talkList"), true);
  preferences.save("talkList", false);
  const reloaded = createHudPreferences(() => storage);
  assert.equal(reloaded.read("talkList"), false);
  reloaded.save("talkList", true);
  assert.equal(createHudPreferences(() => storage).read("talkList"), true);
});

test("a blocked storage accessor keeps the talk list choice for this page", () => {
  const preferences = createHudPreferences(refuse);
  assert.equal(preferences.read("talkList"), true);
  assert.doesNotThrow(() => preferences.save("talkList", false));
  assert.equal(preferences.read("talkList"), false);
  preferences.save("talkList", true);
  assert.equal(preferences.read("talkList"), true);
});

test("blocked storage methods keep a choice without interrupting the frame", () => {
  const preferences = createHudPreferences(() => ({ getItem: refuse, setItem: refuse }));
  assert.equal(preferences.read("talkList"), true);
  assert.doesNotThrow(() => preferences.save("talkList", false));
  assert.equal(preferences.read("talkList"), false);
});

test("a failed write cannot restore an older stored choice", () => {
  const preferences = createHudPreferences(() => ({ getItem: () => "true", setItem: refuse }));
  assert.equal(preferences.read("talkList"), true);
  preferences.save("talkList", false);
  assert.equal(preferences.read("talkList"), false);
});

test("unrecognized stored values use the default", () => {
  for (const value of ["", "off", "0", "FALSE", "null", "{}"])
    assert.equal(createHudPreferences(() => ({ getItem: () => value, setItem: () => undefined })).read("talkList"), true, value);
  assert.equal(createHudPreferences(() => ({ getItem: () => "false", setItem: () => undefined })).read("talkList"), false);
});

test("the video tray starts expanded and remembers mini mode independently", () => {
  const storage = memoryStorage(), preferences = createHudPreferences(() => storage);
  assert.equal(preferences.read("miniVideo"), false);
  preferences.save("miniVideo", true);
  assert.equal(createHudPreferences(() => storage).read("miniVideo"), true);
  assert.equal(preferences.read("talkList"), true);
});
