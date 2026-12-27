import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { setImmediate } from "node:timers/promises";
import { PatientLoad } from "../entry/patientLoad";
import { watchInvitations } from "./invitationRefresh";
import { readCollection } from "./lobbyCollection";

function lobby(t: TestContext, hidden = false) {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const page = Object.assign(new EventTarget(), { document: Object.assign(new EventTarget(), { hidden }) });
  const calls: { url: string; signal: AbortSignal; answer(value: Response): void }[] = [];
  const fetcher = (url: string, init: RequestInit) => new Promise<Response>(answer => {
    calls.push({ url, signal: init.signal!, answer });
  });
  const query = { search: "  blue team ", page: 2, extra: "" };
  const known: string[][] = [];
  const list = new PatientLoad({
    load: signal => readCollection<string>("/office-invites", "invites", query, { signal, fetcher: fetcher as typeof fetch }),
    failure: "Failed", onDone: result => known.push(result.items),
  });
  const leave = watchInvitations(list, page);
  t.after(leave);
  return {
    calls, list, known, leave,
    focus: () => page.dispatchEvent(new Event("focus")),
    online: () => page.dispatchEvent(new Event("online")),
    hide(value: boolean) { page.document.hidden = value; page.document.dispatchEvent(new Event("visibilitychange")); },
    async answer(response: Response) { calls.at(-1)!.answer(response); await setImmediate(); },
    async pass(ms: number) { t.mock.timers.tick(ms); await setImmediate(); },
  };
}
const invitations = (name: string) => Response.json({ invites: [name], total: 15 });

test("focus and the 30 second clock reuse the typed search and page without interrupting a request", async t => {
  const l = lobby(t);
  l.focus();
  assert.equal(l.calls.length, 1);
  await l.answer(invitations("one"));
  await l.pass(29_999);
  assert.equal(l.calls.length, 1);
  await l.pass(1);
  l.focus(); l.online();
  assert.equal(l.calls.length, 2);
  assert.equal(l.calls[1]!.signal.aborted, false);
  await l.answer(invitations("two"));
  l.focus();
  await l.answer(invitations("three"));
  assert.deepEqual(l.known, [["one"], ["two"], ["three"]]);
  assert.deepEqual(l.calls.map(call => call.url), Array(3).fill("/office-invites?search=blue+team&page=2&pageSize=12"));
});

test("a failed refresh keeps the last good page and shares one retry with the button and focus", async t => {
  const l = lobby(t);
  await l.answer(invitations("known"));
  l.focus();
  await l.answer(Response.json({ error: "Please wait." }, { status: 503 }));
  assert.deepEqual(l.list.read(), { phase: "trouble", text: "Please wait.", trying: false });
  assert.deepEqual(l.known, [["known"]]);
  l.focus(); l.list.tryNow(); l.focus();
  await l.pass(4_000);
  assert.equal(l.calls.length, 3);
  await l.answer(invitations("new"));
  assert.deepEqual(l.known, [["known"], ["new"]]);
});

test("hidden pages pause initial reads, retries and timers, and late answers after hiding or leaving do nothing", async t => {
  const l = lobby(t, true);
  l.focus(); l.online(); await l.pass(60_000);
  assert.equal(l.calls.length, 0);
  l.hide(false); l.focus();
  assert.equal(l.calls.length, 1);
  await l.answer(new Response("", { status: 502 }));
  l.hide(true); l.focus(); l.online(); await l.pass(60_000);
  assert.equal(l.calls.length, 1);
  l.hide(false); l.hide(true);
  assert.ok(l.calls[1]!.signal.aborted);
  await l.answer(invitations("hidden"));
  l.hide(false);
  await l.answer(invitations("visible"));
  l.focus(); l.leave();
  assert.ok(l.calls[3]!.signal.aborted);
  await l.answer(invitations("late"));
  l.hide(true); l.hide(false); l.focus(); l.online(); await l.pass(60_000);
  assert.equal(l.calls.length, 4);
  assert.deepEqual(l.known, [["visible"]]);
});
