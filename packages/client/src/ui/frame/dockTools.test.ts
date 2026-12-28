import assert from "node:assert/strict";
import test from "node:test";
import { dockTools, idleDoor } from "./dockTools";
import { EMPTY_STATE } from "./look/emptyState";
import { steps } from "./nextStep";

const state = { ...EMPTY_STATE, me: { ...EMPTY_STATE.me, atDesk: false }, inTalk: false };
const desktop = { phone: false, low: false }, phone = { phone: true, low: false };
const [idle] = steps(state);

test("the bottom bar owns desk travel on desktop and phone", () => {
  for (const room of [desktop, phone]) {
    assert.deepEqual(dockTools(state, room, null, idle), { desk: true, viewPicker: true, weapons: false, followFacing: null });
    assert.equal(dockTools({ ...state, me: { ...state.me, hasDesk: false } }, room, null, idle).desk, false);
    assert.equal(dockTools({ ...state, me: { ...state.me, atDesk: true } }, room, null, idle).desk, false);
  }
  assert.equal(dockTools(state, { ...phone, low: true }, null, idle).desk, true);
});

test("travel actions are never offered twice", () => {
  const [desk] = steps({ ...state, matters: [{ kind: "deskGiven" }] });
  for (const [card, bar] of [[null, desk], [desk, idle]]) assert.equal(dockTools(state, desktop, card, bar).desk, false);
});

test("only first person offers weapons and only third person offers camera follow", () => {
  for (const view of ["2d", "3d", "eyes"] as const) for (const behindMe of [true, false]) {
    const world = { ...state, map: { ...state.map, view, behindMe } };
    const tools = dockTools(world, desktop, null, idle);
    assert.ok(tools.viewPicker);
    assert.equal(tools.weapons, view === "eyes");
    assert.equal(tools.followFacing, view === "3d" ? behindMe : null);
    const menu = dockTools({ ...world, open: "menu" }, desktop, null, idle);
    assert.equal(dockTools({ ...state, map: { ...state.map, has3d: false } }, desktop, null, idle).viewPicker, false);
    assert.equal(menu.desk, false);
  }
});

test("only the first invitation has a floating shortcut", () => {
  const me = { ...state.me, hasDesk: false };
  assert.equal(idleDoor(steps({ ...state, me })[0]), null);
  assert.equal(idleDoor(steps({ ...state, me, office: { ...state.office, all: 1, here: 1 } })[0]), "invite");
  assert.equal(idleDoor(idle), null);
  assert.equal(idleDoor(steps(EMPTY_STATE)[0]), null);
});
