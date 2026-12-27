import assert from "node:assert/strict";
import test from "node:test";
import { OFFICE_DESKS_CHANGED_EVENT, type OfficeDesk } from "@gammyverse/shared";
import { acceptNotice, currentNotice, deskDismissals, DeskAssignmentNoticeState, observeDeskAssignmentChanges } from "./deskAssignmentNotice";
import type { ConversationTransport } from "../media/conversationState";

const OFFICE_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_OFFICE_ID = "55555555-5555-4555-8555-555555555555";
const FIRST_DESK: OfficeDesk = { id: "22222222-2222-4222-8222-222222222222", officeId: OFFICE_ID, zoneId: "first", ownerUsername: null };
const SECOND_DESK: OfficeDesk = { id: "33333333-3333-4333-8333-333333333333", officeId: OFFICE_ID, zoneId: "second", ownerUsername: null };
const CONTEXT = { officeId: OFFICE_ID, username: "alex", sessionKey: "session" };
const OWN_FIRST = [{ ...FIRST_DESK, ownerUsername: "alex" }, SECOND_DESK];
const OWN_SECOND = [FIRST_DESK, { ...SECOND_DESK, ownerUsername: "alex" }];
const selfClaim = [{ ...OWN_FIRST[0]!, givenVersion: null }, SECOND_DESK];
const given = (version: number) => [FIRST_DESK, { ...OWN_SECOND[1]!, givenVersion: version }];

test("a successful self-claim never announces a gift, whichever of the refresh and room event arrives first", () => {
  for (const eventFirst of [true, false]) {
    const state = new DeskAssignmentNoticeState(CONTEXT);
    state.observe([FIRST_DESK, SECOND_DESK], 1);
    const event = () => state.receiveEvent({ officeId: OFFICE_ID, configVersion: 2 });
    if (eventFirst) event();
    state.observe(selfClaim, 2);
    if (!eventFirst) event();
    assert.equal(state.notice, null);
    state.observe(selfClaim, 3);
    assert.equal(state.notice, null, "still quiet after walking and sitting");
  }
});

test("a gift received while away is announced on the first read, even after a later map save", () => {
  const state = new DeskAssignmentNoticeState({ ...CONTEXT, sessionKey: "other-tab" });
  state.observe(given(2), 5);
  assert.match(state.notice ?? "", /assignment changed/);
  state.dismiss();
  state.receiveEvent({ officeId: OFFICE_ID, configVersion: 5 });
  state.observe(given(2), 6);
  assert.equal(state.notice, null);
  state.observe(given(7), 7);
  assert.ok(state.notice, "a new assignment of the same desk is new information");
});

test("nearby changes use the current assignment even when notifications coalesce or the old claim response is late", () => {
  const state = new DeskAssignmentNoticeState(CONTEXT);
  state.observe([FIRST_DESK, SECOND_DESK], 1);
  state.receiveEvent({ officeId: OFFICE_ID, configVersion: 2 });
  state.observe(given(3), 3);
  state.observe(selfClaim, 2);
  assert.ok(state.notice, "a move by someone else wins over the self-claim");
  state.receiveEvent({ officeId: OFFICE_ID, configVersion: 3 });
  state.observe(selfClaim, 5);
  assert.equal(state.notice, null, "an old announcement cannot describe a new self-claim");
  state.receiveEvent({ officeId: OFFICE_ID, configVersion: 5 });
  assert.equal(state.notice, null);
});

test("a background tab cannot swallow an unseen assignment or dismiss a later one", () => {
  const values = new Map<string, string>();
  const storage = () => ({ getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) });
  const tab = (sessionKey: string) => {
    const context = { ...CONTEXT, sessionKey };
    return new DeskAssignmentNoticeState(context, deskDismissals(context, storage));
  };
  const background = tab("old"), active = tab("new");
  background.observe(given(2), 2);
  active.observe(given(2), 3);
  assert.ok(active.notice);
  active.observe(given(5), 5);
  active.dismiss();
  background.dismiss();
  const reopened = tab("again");
  reopened.observe(given(5), 6);
  assert.equal(reopened.notice, null);
  reopened.observe(given(7), 7);
  assert.ok(reopened.notice);
  assert.equal(deskDismissals({ ...CONTEXT, username: "bob" }, storage).read(), 0);
  assert.equal(deskDismissals({ ...CONTEXT, officeId: OTHER_OFFICE_ID }, storage).read(), 0);
});

test("blocked browser storage still permits dismissing a gift for this visit", () => {
  const blocked = deskDismissals(CONTEXT, () => { throw new Error("blocked"); });
  const state = new DeskAssignmentNoticeState(CONTEXT, blocked);
  state.observe(given(2), 2);
  assert.ok(state.notice);
  state.dismiss();
  state.observe(given(2), 3);
  assert.equal(state.notice, null);
});

test("the last card cannot describe a new self-claim or acknowledge a later assignment", () => {
  const state = new DeskAssignmentNoticeState(CONTEXT);
  state.observe(given(2), 2);
  const previous = acceptNotice(null, state);
  assert.equal(currentNotice(previous, state, selfClaim), null);
  assert.equal(currentNotice(previous, state, given(4)), null);
  state.observe(given(4), 4);
  state.dismiss(previous);
  assert.ok(currentNotice(acceptNotice(previous, state), state, given(4)));
});

test("initial join and unrelated members' assignments do not produce a personal notice", () => {
  const state = new DeskAssignmentNoticeState(CONTEXT);
  state.observe(OWN_FIRST, 1);
  assert.equal(state.notice, null);
  state.observe([OWN_FIRST[0]!, { ...SECOND_DESK, ownerUsername: "sam" }], 2);
  assert.equal(state.notice, null);
});
test("a versioned event waits for the matching canonical refresh before announcing an assignment", () => {
  const state = new DeskAssignmentNoticeState(CONTEXT);
  state.observe([FIRST_DESK, SECOND_DESK], 1);
  state.receiveEvent({ officeId: OFFICE_ID, configVersion: 3 });
  state.observe(OWN_FIRST, 2);
  assert.equal(state.notice, null);
  state.observe(OWN_FIRST, 3);
  assert.match(state.notice ?? "", /assignment changed/);
  state.dismiss();
  assert.equal(state.notice, null);
  assert.equal(state.receiveEvent({ officeId: OFFICE_ID, configVersion: 3 }), false);
  assert.equal(state.notice, null);
});
test("canonical refresh before the event preserves the previous ownership transition", () => {
  const state = new DeskAssignmentNoticeState(CONTEXT);
  state.observe(OWN_FIRST, 1);
  state.observe(OWN_SECOND, 2);
  assert.equal(state.notice, null);
  state.receiveEvent({ officeId: OFFICE_ID, configVersion: 2 });
  assert.match(state.notice ?? "", /assignment changed/);
  state.receiveEvent({ officeId: OFFICE_ID, configVersion: 3 });
  state.observe([FIRST_DESK, SECOND_DESK], 3);
  assert.match(state.notice ?? "", /assignment changed/);
});
test("foreign offices and stale snapshots/events cannot replace current notification state", () => {
  const state = new DeskAssignmentNoticeState(CONTEXT);
  state.observe(OWN_FIRST, 2);
  assert.equal(state.receiveEvent({ officeId: OTHER_OFFICE_ID, configVersion: 3 }), false);
  state.observe(OWN_SECOND, 1);
  assert.equal(state.receiveEvent({ officeId: OFFICE_ID, configVersion: 0 }), false);
  state.observe(OWN_FIRST, 3);
  assert.equal(state.notice, null);
});
test("disconnected observer callbacks cannot trigger refreshes or late notices", () => {
  let callback: (payload: unknown) => void = () => {};
  let refreshes = 0;
  let changes = 0;
  const transport: ConversationTransport = { onMessage(event, listener) { assert.equal(event, OFFICE_DESKS_CHANGED_EVENT); callback = listener; return () => {}; }, send() {} };
  const state = new DeskAssignmentNoticeState(CONTEXT);
  const dispose = observeDeskAssignmentChanges(state, transport, { changed() { changes++; }, refresh() { refreshes++; } });
  callback({ officeId: OFFICE_ID, configVersion: 2 });
  assert.equal(refreshes, 1);
  assert.equal(changes, 1);
  dispose();
  callback({ officeId: OFFICE_ID, configVersion: 3 });
  assert.equal(refreshes, 1);
  assert.equal(changes, 1);
});

test("a canonical refresh newer than the assignment event still announces an observed ownership change", () => {
  const state = new DeskAssignmentNoticeState(CONTEXT);
  state.observe(OWN_FIRST, 1);
  state.receiveEvent({ officeId: OFFICE_ID, configVersion: 2 });
  state.observe(OWN_SECOND, 3);
  assert.match(state.notice ?? "", /assignment changed/);
});

test("targeted assignment events stay truthful when coalesced changes restore the original desk", () => {
  const state = new DeskAssignmentNoticeState(CONTEXT);
  state.observe(OWN_FIRST, 1);
  state.receiveEvent({ officeId: OFFICE_ID, configVersion: 2 });
  state.observe(OWN_FIRST, 3);
  assert.match(state.notice ?? "", /assignment changed/);
});
test("looking at the same desks again changes nothing on the screen", () => {
  const state = new DeskAssignmentNoticeState(CONTEXT), first = acceptNotice(null, state);
  state.observe([], 0);
  assert.equal(acceptNotice(first, state), first);
  assert.notEqual(acceptNotice(first, new DeskAssignmentNoticeState(CONTEXT)), first);
});
