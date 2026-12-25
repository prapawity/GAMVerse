import assert from "node:assert/strict";
import test from "node:test";
import {
  ACCESS_REVOKED_CLOSE_CODE, NO_PLACE_CLOSE_CODE, OFFICE_DELETED_CLOSE_CODE, OFFICE_JOIN_REFUSAL, SERVER_RESTART_CLOSE_CODE, SESSION_REPLACED_CLOSE_CODE,
  SIGN_IN_CHANGED_CLOSE_CODE, readOfficeJoinOptions,
} from "@gammyverse/shared";
import { connectionBannerView } from "./connectionBannerView.ts";
import {
  JOIN_TIMEOUT_MS, NETWORK_BACK_SPREAD_MS, OfficeRejoin, REJOIN_FIRST_SPREAD_MS, REJOIN_MAX_DELAY_MS, REJOIN_MIN_DELAY_MS,
  endOfClose, endOfFailedJoin, joinInTime, messageOfClose, rejoinDelayMs, triesAgain,
} from "./officeRejoin.ts";

const OFFICE = "ann:11111111-1111-4111-8111-111111111111";
const OFFICE_ID = "11111111-1111-4111-8111-111111111111";
const refused = (code: number) => Object.assign(new Error("Refused"), { code });

function harness(context: { mock: { timers: { enable(options: { apis: ["setTimeout"] }): void } } }, random = 1) {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const joins: unknown[] = [];
  const rejoin: OfficeRejoin = new OfficeRejoin(() => joins.push(rejoin.options), () => random);
  rejoin.openFor(OFFICE);
  return { rejoin, joins };
}

test("a server restart brings people back, also when no drop came first", () => {
  for (const code of [SERVER_RESTART_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE, 1000, 1006, 1011, 4002, 4003]) {
    assert.equal(triesAgain(endOfClose(code)), true, `close code ${code}`);
  }
});

test("a decision about this person ends the visit", () => {
  assert.equal(endOfClose(SESSION_REPLACED_CLOSE_CODE), "elsewhere");
  assert.equal(endOfClose(ACCESS_REVOKED_CLOSE_CODE), "access");
  assert.equal(endOfClose(OFFICE_DELETED_CLOSE_CODE), "deleted");
  assert.equal(endOfClose(4000), "left");
  for (const end of ["elsewhere", "access", "deleted", "left", "signIn"] as const) assert.equal(triesAgain(end), false, end);
});

test("no free place to stand keeps the visit alive and shows what the server says", context => {
  const { rejoin, joins } = harness(context);
  const reason = "There is no free place to stand in this office.";
  rejoin.joined();
  const end = endOfClose(NO_PLACE_CLOSE_CODE);
  assert.notEqual(end, "access", "the office stays on the person's list");
  const problem = rejoin.ended(end, messageOfClose(NO_PLACE_CLOSE_CODE, reason));
  assert.equal(connectionBannerView("reconnecting", problem)!.text, `${reason} Trying again…`);
  context.mock.timers.tick(REJOIN_MAX_DELAY_MS);
  assert.equal(joins.length, 1);
  for (const code of [ACCESS_REVOKED_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE, 1006, 4002]) assert.equal(messageOfClose(code, "for the log"), undefined, String(code));
});

test("a failed join is tried again unless the server said no to this person", () => {
  assert.equal(endOfFailedJoin(refused(OFFICE_JOIN_REFUSAL.signIn)), "signIn");
  assert.equal(endOfFailedJoin(refused(OFFICE_JOIN_REFUSAL.access)), "access");
  assert.equal(endOfFailedJoin(refused(OFFICE_JOIN_REFUSAL.openElsewhere)), "elsewhere");
  assert.equal(triesAgain(endOfFailedJoin(refused(OFFICE_JOIN_REFUSAL.full))), true);
  for (const error of [refused(OFFICE_JOIN_REFUSAL.tooMany), refused(OFFICE_JOIN_REFUSAL.starting), refused(502), new TypeError("Failed to fetch"), "odd"]) {
    assert.equal(endOfFailedJoin(error), "lost");
  }
});

test("the first try is spread over a few seconds and later waits stay short enough to wait for", () => {
  assert.equal(rejoinDelayMs(0, 0), REJOIN_MIN_DELAY_MS);
  assert.equal(rejoinDelayMs(0, 1), REJOIN_FIRST_SPREAD_MS);
  for (let tries = 1; tries < 200; tries += 1) {
    assert.ok(rejoinDelayMs(tries, 1) <= REJOIN_MAX_DELAY_MS);
    assert.ok(rejoinDelayMs(tries, 1) - rejoinDelayMs(tries, 0) >= 1_000, "100 browsers do not come together");
  }
  assert.equal(rejoinDelayMs(199, 1), REJOIN_MAX_DELAY_MS);
});

test("it keeps trying through an outage of ten minutes", context => {
  const { rejoin, joins } = harness(context);
  rejoin.joined();
  rejoin.ended("lost");
  for (let second = 0; second < 600; second += 1) {
    const before = joins.length;
    context.mock.timers.tick(1_000);
    if (joins.length > before) rejoin.ended(endOfFailedJoin(refused(502)));
  }
  assert.ok(joins.length >= 600_000 / REJOIN_MAX_DELAY_MS - 1, `${joins.length} tries`);
});

test("the returning network and a person who looks at the tab start the waiting try, and nothing else", context => {
  const { rejoin, joins } = harness(context);
  rejoin.joined();
  rejoin.trySoon();
  context.mock.timers.tick(REJOIN_MAX_DELAY_MS);
  assert.equal(joins.length, 0, "an open connection is left alone");
  for (let tries = 0; tries < 8; tries += 1) rejoin.ended("lost");
  rejoin.trySoon(NETWORK_BACK_SPREAD_MS);
  context.mock.timers.tick(NETWORK_BACK_SPREAD_MS);
  assert.equal(joins.length, 1);
  context.mock.timers.tick(REJOIN_MAX_DELAY_MS * 2);
  assert.equal(joins.length, 1, "the old wait is gone");
  rejoin.ended("elsewhere");
  rejoin.trySoon();
  context.mock.timers.tick(REJOIN_MAX_DELAY_MS);
  assert.equal(joins.length, 1, "it never takes the office away from another tab");
});

test("the page can say when it tries again, and says nothing while nothing is planned", context => {
  context.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000 });
  const rejoin = new OfficeRejoin(() => undefined, () => 1);
  rejoin.openFor(OFFICE);
  assert.equal(rejoin.nextTryAtMs, null);
  rejoin.ended("lost");
  assert.equal(rejoin.nextTryAtMs, 1_000 + REJOIN_FIRST_SPREAD_MS);
  context.mock.timers.tick(REJOIN_FIRST_SPREAD_MS);
  assert.equal(rejoin.nextTryAtMs, null, "the try runs now");
  rejoin.ended("lost");
  rejoin.ended("access");
  assert.equal(rejoin.nextTryAtMs, null, "a decision about the person is not tried again");
});

test("only a return by itself is marked as one, and the server accepts what is sent", context => {
  const { rejoin } = harness(context);
  assert.deepEqual(rejoin.options, { tab: rejoin.tab });
  rejoin.joined();
  rejoin.ended("lost");
  assert.deepEqual(rejoin.options, { tab: rejoin.tab, comeback: true });
  assert.deepEqual(readOfficeJoinOptions({ officeId: OFFICE_ID, ...rejoin.options }), { officeId: OFFICE_ID, tab: rejoin.tab, comeback: true });
  rejoin.byHand();
  assert.deepEqual(rejoin.options, { tab: rejoin.tab }, "a click takes the office to this tab");
  assert.notEqual(new OfficeRejoin(() => {}).tab, rejoin.tab);
});

test("another office starts from the beginning, the same office does not", context => {
  const { rejoin, joins } = harness(context);
  rejoin.joined();
  assert.deepEqual(rejoin.ended("lost"), { reason: "lost", tries: 1, wasInside: true });
  assert.equal(rejoin.openFor(OFFICE), false);
  assert.deepEqual(rejoin.ended("full", "Full."), { reason: "full", tries: 2, wasInside: true, message: "Full." });
  assert.equal(rejoin.openFor("ann:other"), true);
  context.mock.timers.tick(REJOIN_MAX_DELAY_MS);
  assert.equal(joins.length, 0, "the try for the old office is cancelled");
  assert.deepEqual(rejoin.ended("lost"), { reason: "lost", tries: 1, wasInside: false });
  assert.equal(rejoin.openFor(null), false);
  assert.equal(rejoin.openFor("ann:other"), true, "leaving and coming back is a new start");
});

test("a join without an answer fails, and a room that opens too late is left", async context => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let open: (room: { leave(): void }) => void = () => {};
  let left = 0;
  const joining = joinInTime(new Promise<{ leave(): void }>(resolve => { open = resolve; }));
  const failed = assert.rejects(joining);
  context.mock.timers.tick(JOIN_TIMEOUT_MS);
  await failed;
  open({ leave: () => { left += 1; } });
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(left, 1);
  const room = { leave() {} };
  assert.equal(await joinInTime(Promise.resolve(room)), room);
  await assert.rejects(joinInTime(Promise.reject(refused(403))), { code: 403 });
});
