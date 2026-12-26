import assert from "node:assert/strict";
import test from "node:test";
import { EditorLayoutScope } from "./editorLayoutScope.js";

test("late map/props reads and saves cannot cross a switch or a switch and return", () => {
  const notifications: boolean[] = [];
  const scope = new EditorLayoutScope(() => "office/ann", notify => notifications.push(notify));
  const original = scope.capture();
  scope.receive("village");
  assert.equal(scope.current(original), false);
  assert.equal(scope.accept(original, "original"), false);
  const village = scope.capture();
  scope.receive("original");
  assert.equal(scope.current(village), false);
  assert.equal(scope.current(original), false, "returning does not revive an old request");
  assert.equal(scope.capture().layoutKind, "original");
  assert.deepEqual(notifications, [false, true, true]);
});

test("a fresh editor read detects a missed switch, while changing office rejects every old read", () => {
  let office = "one/ann";
  const scope = new EditorLayoutScope(() => office, () => {});
  const initial = scope.capture();
  assert.equal(scope.accept(initial, "village"), true);
  assert.equal(scope.capture().layoutKind, "village");
  const village = scope.capture();
  office = "two/ann";
  assert.equal(scope.current(village), false);
  assert.equal(scope.accept(village, "village"), false);
  assert.equal(scope.capture().layoutKind, "original");
});

test("a server layout-changed refusal invalidates reads before the replacement map arrives", () => {
  const scope = new EditorLayoutScope(() => "one/ann", () => {});
  const old = scope.capture();
  scope.invalidate();
  assert.equal(scope.accept(old, "original"), false);
  assert.equal(scope.accept(scope.capture(), "village"), true);
});

test("detected room switches request HTTP even without work; authoritative HTTP does not fetch itself again", () => {
  const refreshes: boolean[] = [];
  const scope = new EditorLayoutScope(() => "office/ann", (notify, refresh) => { if (notify) refreshes.push(refresh); });
  scope.capture();
  scope.receive("village");
  scope.receive("village", false);
  scope.accept(scope.capture(), "original");
  assert.deepEqual(refreshes, [true, false]);
});

test("a live scope switch releases a hanging map read, while an HTTP-discovered switch retains that same grant", async () => {
  const { MapEditorLock } = await import("./mapEditorLock.js");
  const { openMapEditorSource } = await import("./openMapEditorSource.js");
  for (const liveSwitch of [false, true]) {
    const sent: unknown[] = [], lock = new MapEditorLock();
    const scope = new EditorLayoutScope(() => "office/ann", (notify, _refresh, preservePending) => { if (notify && !preservePending) lock.releasePending(); });
    scope.capture();
    const lease = lock.grant({ send: (...args: unknown[]) => { sent.push(args); } });
    let finish!: (value: { layoutKind: "village" }) => void, opened = false;
    const pending = openMapEditorSource({ lock, lease, capture: () => scope.capture(), current: ticket => scope.current(ticket),
      accept: (ticket, source) => scope.accept(ticket, source.layoutKind), read: () => new Promise<{ layoutKind: "village" }>(resolve => { finish = resolve; }),
      opened: () => { opened = true; }, failed: () => {} });
    if (liveSwitch) {
      scope.receive("village");
      assert.deepEqual(sent, [["map-edit-lock", { active: false }]], "released before the hanging HTTP request finishes");
    }
    finish({ layoutKind: "village" }); await pending;
    assert.equal(opened, !liveSwitch);
    assert.equal(lock.current(lease), !liveSwitch);
    assert.equal(sent.length, liveSwitch ? 1 : 0);
  }
});

test("a scheduled original-map update is skipped after an HTTP read opens the village", async () => {
  const { createLeadingTrailingScheduler } = await import("../officeMapUpdates.js");
  const scope = new EditorLayoutScope(() => "office/ann", () => {});
  scope.capture();
  const applied: string[] = [], callbacks: (() => void)[] = [];
  const scheduler = createLeadingTrailingScheduler<{ layoutKind: "original" | "village"; props: string }>(state => {
    if (scope.matches(state.layoutKind)) applied.push(state.props);
  }, 300, { set: callback => { callbacks.push(callback); return callback; }, clear: () => {} });
  scheduler.push({ layoutKind: "original", props: "first original props" });
  scheduler.push({ layoutKind: "original", props: "delayed original props" });
  assert.equal(scope.accept(scope.capture(), "village"), true);
  callbacks.shift()!();
  assert.deepEqual(applied, ["first original props"]);
  scheduler.push({ layoutKind: "village", props: "village props" });
  callbacks.shift()!();
  assert.deepEqual(applied, ["first original props", "village props"]);
  scheduler.cancel();
});


test("a visible HTTP map switch releases a hanging editor read, but its own accepted source keeps the grant", async () => {
  const { MapEditorLock } = await import("./mapEditorLock.js");
  for (const ownRead of [false, true]) {
    const sends: unknown[] = [], lock = new MapEditorLock();
    const scope = new EditorLayoutScope(() => "office/ann", (notify, _refresh, preservePending) => { if (notify && !preservePending) lock.releasePending(); });
    const ticket = scope.capture(), lease = lock.grant({ send: (...args: unknown[]) => { sends.push(args); } });
    if (ownRead) assert.equal(scope.accept(ticket, "village"), true);
    else scope.receive("village", false);
    assert.equal(lock.current(lease), ownRead);
    assert.equal(sends.length, ownRead ? 0 : 1);
  }
});

test("two sessions cannot apply village editor replies after a ten-team upgrade or its rollback", () => {
  const tabs=[new EditorLayoutScope(()=>"office/owner",()=>{}),new EditorLayoutScope(()=>"office/member",()=>{})];
  const pending=tabs.map(tab=>{tab.receive("village");return tab.capture()});
  tabs.forEach(tab=>tab.receive("ten-teams"));
  tabs.forEach((tab,i)=>{assert.equal(tab.current(pending[i]),false);assert.equal(tab.accept(pending[i],"village"),false);assert.equal(tab.readKind(),"ten-teams")});
  const expanded=tabs.map(tab=>tab.capture());tabs.forEach(tab=>tab.receive("village"));
  tabs.forEach((tab,i)=>{assert.equal(tab.current(expanded[i]),false);assert.equal(tab.current(pending[i]),false)});
});
