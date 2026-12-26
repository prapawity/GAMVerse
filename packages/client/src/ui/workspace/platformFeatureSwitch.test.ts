import assert from "node:assert/strict";
import test from "node:test";
import {
  pressSwitch,
  readPlatformFeatures,
  setPlatformFeature,
  type PlatformFeatures,
} from "./platformFeatureSwitch";
import { saveReadback } from "../maintainer/saveReadback";
const FEATURES: PlatformFeatures = {
  mapEditing: true,
  propEditing: true,
  officeCreation: false,
  registration: true,
  googleSignIn: false,
  googleConfigured: false,
};

test("a switch sends the state that was asked for, once, whatever the server has now", async () => {
  const calls: string[] = [];
  const fetcher = (async (url: string | URL, init?: RequestInit) => {
    calls.push(`${init?.method} ${url} ${init?.body}`);
    return Response.json(FEATURES);
  }) as typeof fetch;
  await setPlatformFeature("https://office.test", "officeCreation", false, {
    fetcher,
  });
  await setPlatformFeature("", "registration", true, { fetcher });
  assert.deepEqual(calls, [
    'PATCH https://office.test/api/maintainer/features/office-creation {"enabled":false}',
    'PATCH /api/maintainer/features/registration {"enabled":true}',
  ]);
});
test("a committed feature change with a lost reply rereads live state rather than claiming nothing changed", async () => {
  let writes = 0;
  const fetcher = (async (_url: string | URL, init?: RequestInit) => {
    if (init?.method === "PATCH") {
      writes++;
      throw new TypeError("response lost after commit");
    }
    return Response.json({ ...FEATURES, officeCreation: true });
  }) as typeof fetch;
  const result = await saveReadback(
    () => setPlatformFeature("", "officeCreation", true, { fetcher }),
    () => readPlatformFeatures("", { fetcher }),
  );
  assert.equal(result.status, "reread");
  assert.equal("value" in result && result.value.officeCreation, true);
  assert.equal(writes, 1);
});
test("a refused feature change keeps the actionable server reason", async () => {
  const fetcher = (async () =>
    Response.json(
      { error: "Google sign-in is not configured on this server." },
      { status: 409 },
    )) as typeof fetch;
  const result = await saveReadback(
    () => setPlatformFeature("", "googleSignIn", true, { fetcher }),
    async () => {
      assert.fail("refusal must not retry");
    },
  );
  assert.equal(result.status, "refused");
  assert.ok(
    "error" in result &&
      result.error instanceof Error &&
      result.error.message.length > 0,
  );
});
test("switching off asks first; switching on keeps its requested state", () => {
  assert.deepEqual(
    [pressSwitch(true), pressSwitch(false)],
    [{ step: "ask" }, { step: "set", enabled: true }],
  );
});
