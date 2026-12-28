import assert from "node:assert/strict";
import test from "node:test";
import { finishOfficeMap } from "@gammyverse/shared";
import type { HttpRequest, HttpResponse } from "../http/middleware.js";
import { finishedOfficeMapEndpoint } from "./finishedOfficeMapEndpoint.js";

const TOKEN = "finished-map-service-token-0123456789";
const OFFICE_ID = "12345678-1234-1234-1234-123456789abc";
const map = finishOfficeMap(OFFICE_ID, { layout: { props: [] } }, {
  configVersion: 1, propsVersion: 0, desksVersion: 0, layoutKind: "original",
});
async function call(body: unknown, token = TOKEN, read = async (_id: string): Promise<typeof map | null> => map) {
  let status = 200, answer: unknown, reads = 0;
  const response = { setHeader() {}, sendStatus(code: number) { status = code; },
    status(code: number) { status = code; return response; }, json(value: unknown) { answer = value; } } as unknown as HttpResponse;
  const request = { body, header: () => token } as unknown as HttpRequest;
  await finishedOfficeMapEndpoint(TOKEN, async id => { reads++; assert.equal(id, OFFICE_ID); return read(id); })(request, response);
  return { status, answer, reads };
}

test("finished geometry stays behind the internal token boundary", async () => {
  assert.deepEqual(await call({ officeId: OFFICE_ID }, "wrong"), { status: 401, answer: undefined, reads: 0 });
  assert.deepEqual(await call({ officeId: OFFICE_ID }), { status: 200, answer: map, reads: 1 });
  for (const body of [undefined, {}, { officeId: "bad" }, { officeId: null }]) {
    assert.equal((await call(body)).status, 400);
  }
});

test("missing offices and failed map generation are distinct refusals", async () => {
  assert.equal((await call({ officeId: OFFICE_ID }, TOKEN, async () => null)).status, 404);
  assert.equal((await call({ officeId: OFFICE_ID }, TOKEN, async () => { throw new Error("unavailable"); })).status, 503);
});
