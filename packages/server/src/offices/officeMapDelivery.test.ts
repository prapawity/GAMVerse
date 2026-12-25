import assert from "node:assert/strict";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { MAP_REVISION_EVENT } from "@gammyverse/shared";
import { officeMapFileEndpoint } from "../entrypoints/officeMapFileEndpoint.js";
import { LINE_PATCH_LIMIT_BYTES, OfficeMapDelivery } from "./officeMapDelivery.js";

const OFFICE_ID = "12345678-1234-1234-1234-000000000301";
function fixture() {
  let map = { config: { text: "x".repeat(50_000) } as unknown, configVersion: 1, desksVersion: 1, revision: 4 };
  const got: [string, string][] = [];
  const person = (sessionId: string) => ({ sessionId, send: (event: string) => { got.push([sessionId, event]); } });
  const people = [person("new"), person("old")], delivery = new OfficeMapDelivery(() => map);
  delivery.joined(people[0]!, { officeId: OFFICE_ID, mapByHttp: true });
  delivery.joined(people[1]!, { officeId: OFFICE_ID });
  const broadcast = (event: string, _payload: unknown, options?: { except: { sessionId: string }[] }) => { for (const { sessionId } of people) if (!options?.except.some(entry => entry.sessionId === sessionId)) got.push([sessionId, event]); };
  return { delivery, people, got, broadcast, set: (next: Partial<typeof map>) => { map = { ...map, ...next }; } };
}
const patch = (text: string) => ({ upsert: [{ id: text }], removed: [] }) as never;

test("a browser that loads by HTTP gets only the number; a page of the older release gets the map", () => {
  const f = fixture();
  assert.deepEqual(f.got.splice(0), [["new", MAP_REVISION_EVENT], ["old", "office-map"]]);
  f.delivery.changed(f.people, f.broadcast, null);
  assert.deepEqual(f.got.splice(0), [["new", MAP_REVISION_EVENT], ["old", "office-map"]]);
  f.delivery.changed(f.people, f.broadcast, patch("chair"));
  assert.deepEqual(f.got.splice(0), [["new", "props-changed"], ["old", "props-changed"]], "a small change goes to everybody as before");
  f.delivery.changed(f.people, f.broadcast, patch("x".repeat(LINE_PATCH_LIMIT_BYTES)));
  assert.deepEqual(f.got.splice(0), [["new", MAP_REVISION_EVENT], ["old", "props-changed"]]);
});

test("the map is packed once for everybody, and again after every change", async () => {
  const f = fixture(), first = f.delivery.read();
  assert.equal(f.delivery.read(), first);
  assert.ok((await first).gzip.length < 1_000);
  f.set({ config: { text: "new desk owner" }, revision: 5 });
  assert.match((await f.delivery.read()).plain.toString(), /new desk owner/);
});

async function ask(officeId: string, headers: Record<string, string>, inside = "good") {
  const f = fixture(), answer = { status: 200, headers: {} as Record<string, string>, body: undefined as unknown };
  const response = {
    setHeader: (name: string, value: string) => { answer.headers[name] = value; return response; },
    status: (status: number) => { answer.status = status; return response; },
    json: (body: unknown) => { answer.body = body; }, send: (body: unknown) => { answer.body = body; },
  };
  const endpoint = officeMapFileEndpoint((office, token) => office === OFFICE_ID && token === inside ? f.delivery.read() : null);
  await endpoint({ params: { officeId }, header: (name: string) => headers[name] } as never, response as never);
  return answer;
}

test("only a person inside gets the map file", async () => {
  assert.equal((await ask(OFFICE_ID, {})).status, 401);
  assert.equal((await ask(OFFICE_ID, { cookie: "gv_session=other" })).status, 403);
  assert.equal((await ask("12345678-1234-1234-1234-000000000302", { cookie: "gv_session=good" })).status, 403);
  assert.equal((await ask("../../etc", { cookie: "gv_session=good" })).status, 403);
  const plain = await ask(OFFICE_ID, { cookie: "gv_session=good" }), packed = await ask(OFFICE_ID, { cookie: "gv_session=good", "accept-encoding": "gzip, br" });
  assert.equal(plain.headers["Content-Encoding"], undefined);
  assert.equal(packed.headers["Content-Encoding"], "gzip");
  assert.equal(packed.headers["Cache-Control"], "no-store");
  assert.deepEqual(gunzipSync(packed.body as Buffer), plain.body);
});
