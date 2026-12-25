import assert from "node:assert/strict";
import test from "node:test";
import { bindPageSuspension, bindRetryTriggers } from "./voicePageLifecycle";

function page() { return { document: Object.assign(new EventTarget(), { visibilityState: "hidden" }), window: new EventTarget() }; }

test("voice retries when the network returns and when the tab becomes visible, but not when it is hidden", () => {
  const fake = page(); let retries = 0;
  const release = bindRetryTriggers({ retryNow: () => { retries++; } }, fake);
  fake.window.dispatchEvent(new Event("online")); assert.equal(retries, 1);
  fake.document.dispatchEvent(new Event("visibilitychange")); assert.equal(retries, 1);
  fake.document.visibilityState = "visible"; fake.document.dispatchEvent(new Event("visibilitychange")); assert.equal(retries, 2);
  release(); fake.window.dispatchEvent(new Event("online")); assert.equal(retries, 2);
});

test("a frozen page suspends voice and a returning one resumes it", () => {
  const fake = page(); const calls: string[] = [];
  const release = bindPageSuspension(() => calls.push("suspend"), () => calls.push("resume"), fake);
  fake.document.dispatchEvent(new Event("freeze")); fake.document.dispatchEvent(new Event("resume"));
  fake.window.dispatchEvent(new Event("pagehide")); fake.window.dispatchEvent(new Event("pageshow"));
  release(); fake.window.dispatchEvent(new Event("pagehide"));
  assert.deepEqual(calls, ["suspend", "resume", "suspend", "resume"]);
});
