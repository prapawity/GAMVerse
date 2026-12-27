import assert from "node:assert/strict";
import test from "node:test";
import { dockTools, phoneIdleDoor } from "./dockTools";
import { EMPTY_STATE } from "./look/emptyState";
import { steps } from "./nextStep";

const state = { ...EMPTY_STATE, me: { ...EMPTY_STATE.me, atDesk: false }, inTalk: false };
const desktop = { phone: false, low: false }, phone = { phone: true, low: false };
const [idle] = steps(state);

test("the dock owns idle travel, leaving the short phone desk shortcut in Menu", () => {
  for (const room of [desktop, phone]) {
    assert.deepEqual(dockTools(state, room, null, idle), { desk: true, chair: { state: "off" }, above: false, toys: false });
    assert.equal(dockTools({ ...state, me: { ...state.me, hasDesk: false } }, room, null, idle).desk, false);
    assert.equal(dockTools({ ...state, me: { ...state.me, atDesk: true } }, room, null, idle).desk, false);
  }
  assert.equal(dockTools(state, { ...phone, low: true }, null, idle).desk, false);
});

test("travel actions are never offered twice, and a journey still hides manual chair control", () => {
  const [desk] = steps({ ...state, matters: [{ kind: "deskGiven" }] });
  const [chair] = steps({ ...state, matters: [{ kind: "seatHint" }] });
  for (const [card, bar] of [[null, desk], [desk, idle]]) assert.equal(dockTools(state, desktop, card, bar).desk, false);
  for (const [card, bar] of [[null, chair], [chair, idle]]) assert.equal(dockTools(state, desktop, card, bar).chair, null);
  assert.equal(dockTools({ ...state, matters: [{ kind: "walking", to: null }] }, desktop, null, idle).chair, null);
  assert.equal(dockTools({ ...state, map: { ...state.map, chairRide: { state: "riding" } } }, desktop, null, idle).chair?.state, "riding");
});

test("3D and first person both offer Toys and the way back, without repeating Menu controls", () => {
  for (const view of ["3d", "eyes"] as const) {
    const world = { ...state, map: { ...state.map, view } };
    const tools = dockTools(world, desktop, null, idle);
    assert.ok(tools.above && tools.toys);
    const menu = dockTools({ ...world, open: "menu" }, desktop, null, idle);
    assert.equal(menu.above, false);
    assert.equal(menu.desk, false);
  }
});

test("the two new idle actions have a phone door without adding an idle card", () => {
  const me = { ...state.me, hasDesk: false };
  assert.equal(phoneIdleDoor(steps({ ...state, me })[0]), "desks");
  assert.equal(phoneIdleDoor(steps({ ...state, me, office: { ...state.office, all: 1, here: 1 } })[0]), "invite");
  assert.equal(phoneIdleDoor(idle), null);
  assert.equal(phoneIdleDoor(steps(EMPTY_STATE)[0]), null);
});
