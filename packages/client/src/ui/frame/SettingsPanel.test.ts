import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { DeviceFaults } from "../settings/deviceState";
import { FrameProvider, RoomProvider } from "./frameContext";
import type { FrameRoom } from "./frameRoom";
import type { FrameViews, FrameWishes } from "./frameWishes";
import { FrameStore } from "./frameStore";
import { EMPTY_STATE } from "./look/emptyState";

Object.assign(globalThis, { React });
async function panel(faults: DeviceFaults, micOpen = false) {
  const { SettingsPanel } = await import("./SettingsPanel"), settings = { ...EMPTY_STATE.settings, trying: true, trial: { faults, micOpen, tries: 1 }, noMic: faults.mic === "blocked" ? "set.blocked" as const : "set.notAsked" as const };
  return renderToStaticMarkup(React.createElement(FrameProvider, {
    store: new FrameStore({ ...EMPTY_STATE, settings }), wishes: {} as FrameWishes, views: {} as FrameViews,
    children: React.createElement(RoomProvider, { value: { phone: false, wide: true, tight: false } as FrameRoom }, React.createElement(SettingsPanel)),
  }));
}

test("the settings in the office say which device does not work and the way out, and show no level of a mic that is not open", async () => {
  const blocked = await panel({ mic: "blocked", camera: "inUse" });
  assert.match(blocked, /does not allow the mic.*Camera in use by another application.*Allow microphone or camera access in browser site settings.*<button.*Check again/);
  assert.match(blocked, /<option value=""[^>]*>Blocked<\/option>/);
  assert.doesNotMatch(blocked, /role="meter"/);
});

test("devices that work show the level and no trouble", async () => {
  const works = await panel({ mic: null, camera: null }, true);
  assert.doesNotMatch(works, />Account<|Change password|Sign out/);
  assert.match(works, /class="f-speaker-test".*aria-label="Test speaker"/);
  assert.match(works, /role="meter"/); assert.doesNotMatch(works, /Check again/); assert.match(works, /Not requested/);
});

test("profile links to sign-in methods once and respects install availability", async () => {
  const { ProfileButton, ProfilePanel } = await import("./ProfilePanel");
  const render = (mayInstall: boolean) => renderToStaticMarkup(React.createElement(FrameProvider, {
    store: new FrameStore({ ...EMPTY_STATE, open: "profile", account: { ...EMPTY_STATE.account, mayInstall } }),
    wishes: {} as FrameWishes, views: {} as FrameViews,
    children: React.createElement(React.Fragment, null, React.createElement(ProfileButton), React.createElement(ProfilePanel)),
  }));
  const html = render(true);
  assert.match(html, /aria-expanded="true" aria-label="Profile"/);
  assert.match(html, /Settings.*Change character.*Sign-in.*Install app.*Sign out/);
  assert.doesNotMatch(html, /Sign in with Google|Change password/);
  assert.doesNotMatch(render(false), /Install app/);
});
