import assert from "node:assert/strict";
import test from "node:test";
import { playsOwnTab } from "./sharedSurface.js";

const shared = (displaySurface: string, handle?: string | null) => ({ getVideoTracks: () => [{ getSettings: () => ({ displaySurface }), ...(handle === undefined ? {} : { getCaptureHandle: () => (handle === null ? null : { handle }) }) }] });

test("the voices of the others are joined only when the shared sound does not hold them already", () => {
  assert.equal(playsOwnTab(shared("browser", "this page"), "this page"), true, "this tab plays them");
  assert.equal(playsOwnTab(shared("browser", null), "this page"), false, "another tab does not");
  assert.equal(playsOwnTab(shared("browser", "a colleague's page"), "this page"), false);
  assert.equal(playsOwnTab(shared("monitor", null), "this page"), true, "a whole screen brings the sound of the computer");
  assert.equal(playsOwnTab(shared("browser"), "this page"), true, "a browser that cannot tell: rather once than twice");
});
