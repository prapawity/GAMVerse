import assert from "node:assert/strict";
import test from "node:test";
import { chooseOfficeConnection } from "./officeProtocolChoice";

const options = { officeId: "11111111-1111-4111-8111-111111111111" };
const old = { name: "old" }, next = { name: "next" };

test("the server's preference selects the line and sends the cookie on the preference request", async () => {
  const calls: unknown[] = [];
  const line = await chooseOfficeConnection("https://office.example", options,
    async () => { calls.push("old"); return old; }, async () => { calls.push("next"); return next; },
    async (url, init) => { calls.push([url, init?.credentials, init?.cache]); return { ok: true, json: async () => ({ version: 1 }) }; });
  assert.equal(line, next);
  assert.deepEqual(calls, [["https://office.example/media/office-protocol/" + options.officeId, "include", "no-store"], "next"]);
});

test("missing, unknown, refused and unreachable preferences safely select the old line", async () => {
  for (const request of [
    async () => ({ ok: false, json: async () => ({ version: 1 }) }),
    async () => ({ ok: true, json: async () => ({ version: 0 }) }),
    async () => ({ ok: true, json: async () => ({ version: 2 }) }),
    async () => { throw new Error("offline"); },
  ]) {
    let attempts = 0;
    assert.equal(await chooseOfficeConnection("https://office.example", options, async () => old,
      async () => { attempts++; return next; }, request), old);
    assert.equal(attempts, 0);
  }
});

test("a failed new line immediately falls back to the old join with the original options", async () => {
  let attempts = 0;
  assert.equal(await chooseOfficeConnection("https://office.example", options,
    async () => { attempts++; return old; }, async () => { attempts++; throw new Error("upgrade refused"); },
    async () => ({ ok: true, json: async () => ({ version: 1 }) })), old);
  assert.equal(attempts, 2);
});


test("authoritative room refusals do not repeat admission on the old line", async () => {
  for (const code of [401, 403, 409, 423, 429, 503]) {
    const refusal = Object.assign(new Error("The room refused this join."), { code });
    let legacyTries = 0;
    await assert.rejects(chooseOfficeConnection("https://office.example", options,
      async () => { legacyTries++; return old; }, async () => { throw refusal; },
      async () => ({ ok: true, json: async () => ({ version: 1 }) })), refusal);
    assert.equal(legacyTries, 0);
  }
});
