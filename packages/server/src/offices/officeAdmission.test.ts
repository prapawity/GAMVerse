import assert from "node:assert/strict";
import test from "node:test";
import { OFFICE_JOIN_REFUSAL } from "@gammyverse/shared";
import { JOINS_PER_ACCOUNT, JOINS_PER_ADDRESS, createOfficeAdmission, type JoinQueries, type OfficePlaces } from "./officeAdmission.js";

const OFFICE_ID = "12345678-1234-1234-1234-123456789abc";
const ORIGIN = (process.env.CLIENT_ORIGIN ?? "http://localhost:5173").split(",")[0]!.trim();
const COOKIE = "gv_session=token-a";

function fixture(overrides: Partial<JoinQueries> & { places?: Partial<OfficePlaces>; proxy?: boolean; admit?: () => Promise<boolean> } = {}) {
  const calls = { account: 0, role: 0, admit: 0 };
  const places: OfficePlaces = { capacity: 5, onlineOthers: () => 0, openElsewhere: () => false, ...overrides.places };
  const admission = createOfficeAdmission({
    account: async token => { calls.account += 1; return overrides.account ? overrides.account(token) : { username: token, nickname: null, role: "user", characterId: "female-a" }; },
    officeRole: async (...args) => { calls.role += 1; return overrides.officeRole ? overrides.officeRole(...args) : "user"; },
    rooms: { admit: async () => { calls.admit += 1; return overrides.admit ? overrides.admit() : true; }, openRoom: () => ({ places }) },
    env: overrides.proxy ? { TRUST_PROXY_HEADERS: "1" } : {},
    now: () => 1_000,
  });
  const join = (headers: Record<string, string> = {}, options: unknown = { officeId: OFFICE_ID }) =>
    admission(options, { headers: new Headers({ origin: ORIGIN, cookie: COOKIE, ...headers }) });
  return { calls, join };
}
const refusal = (reason: keyof typeof OFFICE_JOIN_REFUSAL) => ({ code: OFFICE_JOIN_REFUSAL[reason] });

test("without a sign-in there is no seat, no database work and no room", async () => {
  const f = fixture();
  await assert.rejects(f.join({ cookie: "" }), refusal("signIn"));
  await assert.rejects(f.join({ cookie: "other=1" }), refusal("signIn"));
  await assert.rejects(f.join({ origin: "https://attacker.invalid" }), refusal("access"));
  assert.deepEqual(f.calls, { account: 0, role: 0, admit: 0 });
});

test("an ended sign-in, a stranger to the office and an invented office id open no room", async () => {
  const ended = fixture({ account: async () => null });
  await assert.rejects(ended.join(), refusal("signIn"));
  const stranger = fixture({ officeRole: async () => null });
  await assert.rejects(stranger.join(), refusal("access"));
  await assert.rejects(stranger.join({}, { officeId: "x", role: "maintainer" }), refusal("access"));
  await assert.rejects(stranger.join({}, undefined), refusal("access"));
  assert.equal(ended.calls.admit + stranger.calls.admit, 0);
});

test("a member gets a plain yes, so that the room checks again when the socket opens", async () => {
  assert.equal(await fixture().join(), true);
});

test("a full office says so instead of opening a second one", async () => {
  const f = fixture({ places: { onlineOthers: username => username === "token-a" ? 5 : 4 } });
  await assert.rejects(f.join(), { ...refusal("full"), message: "This office is full (5 people)." });
  assert.equal(await f.join({ cookie: "gv_session=token-b" }), true);
});

test("a tab that comes back by itself does not throw out the same person elsewhere, a person who opens the office does", async () => {
  const f = fixture({ places: { openElsewhere: (_username, tab) => tab !== "tab-newer" } });
  await assert.rejects(f.join({}, { officeId: OFFICE_ID, tab: "tab-older", comeback: true }), refusal("openElsewhere"));
  assert.equal(await f.join({}, { officeId: OFFICE_ID, tab: "tab-newer", comeback: true }), true);
  assert.equal(await f.join({}, { officeId: OFFICE_ID, tab: "tab-older" }), true);
});

test("one account cannot take many seats, and does not use up the tries of others", async () => {
  const f = fixture();
  for (let index = 0; index < JOINS_PER_ACCOUNT; index += 1) assert.equal(await f.join(), true);
  await assert.rejects(f.join(), refusal("tooMany"));
  assert.equal(await f.join({ cookie: "gv_session=token-b" }), true);
});

test("one address may bring a whole company back at once, but not flood the database", async () => {
  const f = fixture({ proxy: true, account: async () => null });
  const from = (address: string) => f.join({ "x-forwarded-for": address });
  for (let index = 0; index < JOINS_PER_ADDRESS; index += 1) await assert.rejects(from("10.0.0.1"), refusal("signIn"));
  const before = f.calls.account;
  await assert.rejects(from("10.0.0.1"), refusal("tooMany"));
  assert.equal(f.calls.account, before);
  await assert.rejects(from("10.0.0.2"), refusal("signIn"));
  assert.ok(JOINS_PER_ADDRESS >= 1_000, "100 people behind one address, each trying again every few seconds");
});

test("the address limit needs the trusted proxy setting: without it everybody would share one address", async () => {
  const f = fixture({ account: async () => null });
  for (let index = 0; index <= JOINS_PER_ADDRESS; index += 1) await assert.rejects(f.join({ "x-forwarded-for": "10.0.0.1" }), refusal("signIn"));
});

test("a room that does not open and a broken database ask for another try, without details", async () => {
  await assert.rejects(fixture({ admit: async () => false }).join(), refusal("starting"));
  const broken = fixture({ account: async () => { throw Object.assign(new Error("connect 10.1.2.3"), { code: "ECONNREFUSED" }); } });
  await assert.rejects(broken.join(), { ...refusal("starting"), message: "The office is not available right now. Please try again." });
});
