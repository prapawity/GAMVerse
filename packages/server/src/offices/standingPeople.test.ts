import assert from "node:assert/strict";
import test from "node:test";
import { PlayerState } from "@gammyverse/shared";
import { officePeopleEndpoint } from "../entrypoints/officePeopleEndpoint.js";
import type { HttpRequest, HttpResponse } from "../http/middleware.js";
import { askForStandingPeople, standingPeople } from "./standingPeople.js";

const TOKEN = "service-token-0123456789-0123456789", OFFICE_ID = "12345678-1234-1234-1234-123456789abc";
const ADA = { username: "ada", x: 1, z: 2 };

function call(body: unknown, token = TOKEN) {
  let status = 200, answer: unknown, asked = 0;
  const response = { sendStatus: (code: number) => { status = code; }, status: (code: number) => { status = code; return response; }, json: (value: unknown) => { answer = value; } } as unknown as HttpResponse;
  officePeopleEndpoint(TOKEN, () => { asked += 1; return { names: ["Ada"], people: [ADA] }; })({ header: () => token, body } as unknown as HttpRequest, response);
  return { status, answer, asked };
}

test("only the API may ask where people stand", () => {
  assert.deepEqual(call({ officeId: OFFICE_ID }, "wrong"), { status: 401, answer: undefined, asked: 0 });
  assert.deepEqual(call({ officeId: OFFICE_ID }), { status: 200, answer: { names: ["Ada"], people: [ADA] }, asked: 1 });
  for (const body of [undefined, {}, { officeId: "x" }, { officeId: 4 }]) assert.equal(call(body).asked, 0);
});

test("people who sit, drive, lost the line or walk through things need no free floor", () => {
  const player = (username: string, changes: Partial<PlayerState> = {}) => Object.assign(new PlayerState(), { username, x: 1, z: 2, presence: "online", sittingPropId: "", vehicleId: "" }, changes);
  const players = new Map([["1", player("ada")], ["2", player("bo", { sittingPropId: "chair::seat:0" })], ["3", player("cy", { vehicleId: "car" })], ["4", player("di", { presence: "away" })], ["5", player("eve")]]);
  assert.deepEqual(standingPeople(players, sessionId => sessionId === "5"), [ADA]);
});

test("a save never fails because the realtime process is away or answers nonsense", async () => {
  assert.deepEqual(await askForStandingPeople(OFFICE_ID, async (action, body) => { assert.deepEqual([action, body], ["offices/people", { officeId: OFFICE_ID }]); return { people: [ADA, { username: "bo", x: "1", z: 2 }, null] }; }), [ADA]);
  assert.deepEqual(await askForStandingPeople(OFFICE_ID, async () => { throw new Error("away"); }), []);
  for (const answer of [null, {}, { people: 4 }]) assert.deepEqual(await askForStandingPeople(OFFICE_ID, async () => answer), []);
});
