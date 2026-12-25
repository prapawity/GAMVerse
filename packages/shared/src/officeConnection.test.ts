import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  ACCESS_REVOKED_CLOSE_CODE, APP_VERSION, NO_PLACE_CLOSE_CODE, OFFICE_DELETED_CLOSE_CODE, SERVER_RESTART_CLOSE_CODE, SESSION_REPLACED_CLOSE_CODE,
  SIGN_IN_CHANGED_CLOSE_CODE, isMapRevision, isOfficeId, isOfficeRoleChange, isServerVersion, readOfficeJoinOptions,
} from "./index.js";

const OFFICE_ID = "00000000-0000-4000-8000-00000000000a";
// Independent copy of what Colyseus 0.18 itself sends (@colyseus/shared-types, CloseCode).
const COLYSEUS_SERVER_SHUTDOWN = 4001;
const COLYSEUS_CLOSE_CODES = [1000, 1001, 1005, 1006, 4000, 4001, 4002, 4003, 4010];

test("the app's own close codes never collide with one that Colyseus uses", () => {
  const own = [OFFICE_DELETED_CLOSE_CODE, SESSION_REPLACED_CLOSE_CODE, ACCESS_REVOKED_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE, NO_PLACE_CLOSE_CODE];
  assert.equal(new Set(own).size, own.length);
  for (const code of own) assert.equal(COLYSEUS_CLOSE_CODES.includes(code), false, `${code} belongs to Colyseus`);
  assert.equal(SERVER_RESTART_CLOSE_CODE, COLYSEUS_SERVER_SHUTDOWN);
});

test("join options: only a canonical office id is accepted, a second spelling would open a second room", () => {
  assert.equal(isOfficeId(OFFICE_ID), true);
  for (const officeId of [OFFICE_ID.toUpperCase(), ` ${OFFICE_ID}`, "office", "", 7, null, undefined, { officeId: OFFICE_ID }]) {
    assert.equal(readOfficeJoinOptions({ officeId }), null, String(officeId));
  }
  for (const value of [null, undefined, "x", [], 3]) assert.equal(readOfficeJoinOptions(value), null);
});

test("join options: only a clear yes means that the browser loads the map by HTTP", () => {
  assert.deepEqual(readOfficeJoinOptions({ officeId: OFFICE_ID, mapByHttp: true }), { officeId: OFFICE_ID, mapByHttp: true });
  for (const mapByHttp of [false, 1, "true", null]) assert.deepEqual(readOfficeJoinOptions({ officeId: OFFICE_ID, mapByHttp }), { officeId: OFFICE_ID }, String(mapByHttp));
});

test("join options: a bad position is dropped, a bad tab or comeback refuses the join, extra fields never pass", () => {
  assert.deepEqual(readOfficeJoinOptions({ officeId: OFFICE_ID, lastPosition: { x: 1.5, z: -2 }, tab: "aB3_-xyz", comeback: true }),
    { officeId: OFFICE_ID, lastPosition: { x: 1.5, z: -2 }, tab: "aB3_-xyz", comeback: true });
  assert.deepEqual(readOfficeJoinOptions({ officeId: OFFICE_ID, tab: "aB3_-xyz", comeback: false }), { officeId: OFFICE_ID, tab: "aB3_-xyz" });
  for (const lastPosition of [{ x: Number.NaN, z: 1 }, { x: 1 }, "here", null]) {
    assert.deepEqual(readOfficeJoinOptions({ officeId: OFFICE_ID, lastPosition }), { officeId: OFFICE_ID });
  }
  for (const tab of ["", "short", "a b c d e f", "x".repeat(65), 5, null, {}]) assert.equal(readOfficeJoinOptions({ officeId: OFFICE_ID, tab }), null);
  for (const comeback of [1, "yes", null, true]) assert.equal(readOfficeJoinOptions({ officeId: OFFICE_ID, comeback }), null, "without a tab name nobody can come back");
  assert.deepEqual(readOfficeJoinOptions({ officeId: OFFICE_ID, role: "maintainer", username: "root" }), { officeId: OFFICE_ID });
});

test("room messages about the map, the release and the role are checked before use", () => {
  assert.equal(isMapRevision({ revision: 0 }), true);
  for (const value of [{ revision: -1 }, { revision: 1.5 }, { revision: "1" }, {}, null]) assert.equal(isMapRevision(value), false);
  assert.equal(isServerVersion({ version: "1.2.1" }), true);
  for (const value of [{ version: "" }, { version: 1 }, { version: "x".repeat(65) }, null]) assert.equal(isServerVersion(value), false);
  for (const role of ["owner", "admin", "user", "maintainer"]) assert.equal(isOfficeRoleChange({ role }), true);
  for (const value of [{ role: "root" }, { role: null }, {}, null]) assert.equal(isOfficeRoleChange(value), false);
});

test("the release number is the one the release workflow raises", () => {
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
  assert.equal(APP_VERSION, version);
});
