import assert from "node:assert/strict";
import test from "node:test";
import { FEATURE_SWITCHES, GOOGLE_NOT_READY_TEXT, pressSwitch, setPlatformFeature, switchState, type PlatformFeatureKey, type PlatformFeatures } from "./platformFeatureSwitch";

const FEATURES: PlatformFeatures = { mapEditing: true, propEditing: true, officeCreation: false, registration: true, googleSignIn: false, googleConfigured: false };
const recorder = (answer: () => Response) => {
  const calls: string[] = [];
  return { calls, fetcher: (async (url: string | URL, init?: RequestInit) => { calls.push(`${init?.method} ${String(url)} ${String(init?.body)}`); return answer(); }) as typeof fetch };
};

test("a switch sends the state that was asked for, once, whatever the server has now", async () => {
  const { calls, fetcher } = recorder(() => Response.json(FEATURES));
  await setPlatformFeature("https://office.test", "officeCreation", false, { fetcher });
  await setPlatformFeature("", "registration", true, { fetcher });
  assert.deepEqual(calls, ['PATCH https://office.test/api/maintainer/features/office-creation {"enabled":false}', 'PATCH /api/maintainer/features/registration {"enabled":true}']);
});

test("a switch that did not work says that nothing changed", async () => {
  await assert.rejects(setPlatformFeature("", "mapEditing", false, recorder(() => new Response("<html>", { status: 500 }))), /Nothing was switched/);
});

test("switching off asks with the effect on people, switching on does not, and the state is said in words", () => {
  assert.deepEqual([pressSwitch(true), pressSwitch(false)], [{ step: "ask" }, { step: "set", enabled: true }]);
  for (const key of Object.keys(FEATURE_SWITCHES) as PlatformFeatureKey[]) {
    const { on, off, effect } = FEATURE_SWITCHES[key];
    assert.match(on, /^On\. /); assert.match(off, /^Off\. /);
    assert.match(effect, /people|nobody|owner/i, key);
  }
  assert.equal(switchState(FEATURES, "mapEditing"), FEATURE_SWITCHES.mapEditing.on);
  assert.equal(switchState(FEATURES, "officeCreation"), FEATURE_SWITCHES.officeCreation.off);
  assert.equal(switchState(FEATURES, "googleSignIn"), GOOGLE_NOT_READY_TEXT);
});
