import assert from "node:assert/strict";
import test from "node:test";
import { AppUpdate, TAKE_OVER_TIMEOUT_MS, UPDATE_CHECK_INTERVAL_MS, type UpdateBrowser } from "./appUpdate.ts";

type State = ServiceWorker["state"];
function fakeWorker(state: State) {
  const listeners: (() => void)[] = [];
  const messages: unknown[] = [];
  return {
    state, messages, postMessage: (message: unknown) => { messages.push(message); },
    addEventListener: (_type: string, listener: () => void) => { listeners.push(listener); },
    become(next: State) { this.state = next; for (const listener of listeners) listener(); },
  };
}
type FakeWorker = ReturnType<typeof fakeWorker>;

function fakeBrowser(options: { worker?: boolean; stored?: Map<string, string> } = {}) {
  const found: (() => void)[] = [];
  const switched: (() => void)[] = [];
  const stored = options.stored ?? new Map<string, string>();
  const registration = {
    active: fakeWorker("activated") as FakeWorker | null, waiting: null as FakeWorker | null, installing: null as FakeWorker | null, updates: 0,
    async update() { registration.updates += 1; },
    addEventListener: (_type: string, listener: () => void) => { found.push(listener); },
  };
  const page = { reloads: 0, typed: false };
  const browser = {
    serviceWorker: options.worker === false ? null : { ready: Promise.resolve(registration), getRegistration: async () => registration, addEventListener: (_type: string, listener: () => void) => { switched.push(listener); } },
    storage: { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => { stored.set(key, value); } },
    hasTypedText: () => page.typed,
    reload: () => { page.reloads += 1; },
  } as unknown as UpdateBrowser;
  const release = () => {
    const worker = fakeWorker("installing");
    registration.installing = worker;
    for (const listener of found) listener();
    registration.waiting = worker;
    worker.become("installed");
    return worker;
  };
  return { browser, registration, page, stored, release, switchedElsewhere: () => { for (const listener of switched) listener(); } };
}

async function openPage(context: { mock: { timers: { enable(options: { apis: ("setTimeout" | "setInterval")[] }): void } } }, fake: ReturnType<typeof fakeBrowser>, inOffice: boolean) {
  context.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const update = new AppUpdate(fake.browser, "1.0.0");
  update.setInOffice(inOffice);
  update.start();
  await new Promise(setImmediate);
  return update;
}

test("in an office a new version waits for the click, and one click is enough", async context => {
  const fake = fakeBrowser();
  const update = await openPage(context, fake, true);
  assert.equal(update.offered(), false);
  const worker = fake.release();
  assert.equal(update.offered(), true);
  assert.deepEqual([fake.page.reloads, worker.messages], [0, []], "a running meeting is not interrupted");
  update.reload();
  assert.deepEqual(worker.messages, [{ type: "SKIP_WAITING" }]);
  assert.equal(fake.page.reloads, 0, "the old worker would still serve the old page");
  worker.become("activated");
  context.mock.timers.tick(TAKE_OVER_TIMEOUT_MS);
  assert.equal(fake.page.reloads, 1);
});

test("outside an office the new version comes by itself", async context => {
  const fake = fakeBrowser();
  fake.registration.waiting = fakeWorker("installed");
  await openPage(context, fake, false);
  fake.registration.waiting.become("activated");
  assert.equal(fake.page.reloads, 1);
});

test("leaving the office with an update waiting brings the new version", async context => {
  const fake = fakeBrowser();
  const update = await openPage(context, fake, true);
  const worker = fake.release();
  update.later();
  assert.equal(update.offered(), false);
  update.setInOffice(false);
  worker.become("activated");
  assert.equal(fake.page.reloads, 1);
});

test("text that somebody is typing is not thrown away, and a reload that did not help is not repeated", async context => {
  const typing = fakeBrowser();
  typing.page.typed = true;
  const asked = await openPage(context, typing, false);
  const worker = typing.release();
  assert.deepEqual([worker.messages.length, asked.offered()], [0, true]);

  const stuck = fakeBrowser({ stored: new Map([["gammyverse.update.reloadedFrom", "1.0.0"]]) });
  stuck.registration.waiting = fakeWorker("installed");
  const update = new AppUpdate(stuck.browser, "1.0.0");
  update.start();
  await new Promise(setImmediate);
  assert.deepEqual([stuck.registration.waiting.messages.length, update.offered()], [0, true], "it asks instead of reloading for ever");
});

test("the first installation is not an update", async context => {
  const fake = fakeBrowser();
  fake.registration.active = null;
  const update = await openPage(context, fake, true);
  fake.release();
  assert.equal(update.offered(), false);
});

test("a page whose files another tab replaced offers the reload", async context => {
  const fake = fakeBrowser();
  const update = await openPage(context, fake, true);
  fake.switchedElsewhere();
  assert.equal(update.offered(), true);
  update.reload();
  assert.equal(fake.page.reloads, 1);
});

test("it asks for updates every half hour and when the server runs another version", async context => {
  const fake = fakeBrowser();
  const update = await openPage(context, fake, true);
  context.mock.timers.tick(UPDATE_CHECK_INTERVAL_MS);
  assert.equal(fake.registration.updates, 1);
  await update.serverVersion({ version: "1.0.0" });
  await update.serverVersion({ version: 2 });
  assert.equal(fake.registration.updates, 1);
  await update.serverVersion({ version: "1.1.0" });
  assert.equal(fake.registration.updates, 2);
});

test("without a service worker a plain reload is offered once for each server version", async context => {
  const fake = fakeBrowser({ worker: false });
  const update = await openPage(context, fake, true);
  await update.serverVersion({ version: "1.1.0" });
  assert.equal(update.offered(), true);
  update.reload();
  assert.equal(fake.page.reloads, 1);
  const again = new AppUpdate(fake.browser, "1.0.0");
  again.setInOffice(true);
  await again.serverVersion({ version: "1.1.0" });
  assert.equal(again.offered(), false);
});

test("an explicit reload after failed imports protects typed work even without a service worker", () => {
  const { browser, page } = fakeBrowser({ worker: false });
  const update = new AppUpdate(browser);
  update.setInOffice(true);
  page.typed = true;
  assert.equal(update.reloadAfterFailure(), false);
  assert.equal(page.reloads, 0);
  page.typed = false;
  assert.equal(update.reloadAfterFailure(), true);
  assert.equal(page.reloads, 1);
});
