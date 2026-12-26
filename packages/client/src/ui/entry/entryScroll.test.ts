import assert from "node:assert/strict";
import test from "node:test";
import { entryScrollStepPx, moreEntryContent } from "./entryScroll";
test("the way-in scroll affordance appears only while lower content remains and tolerates rounding", () => {
  assert.equal(moreEntryContent(0, 500, 500), false);
  assert.equal(moreEntryContent(0, 501, 500), false);
  assert.equal(moreEntryContent(0, 502, 500), true);
  assert.equal(moreEntryContent(300, 800, 500), false);
  assert.equal(moreEntryContent(299, 800, 500), false);
  assert.equal(moreEntryContent(-10, 800, 500), true);
  assert.equal(entryScrollStepPx(400), 300);
  assert.equal(entryScrollStepPx(30), 50);
});

test("a cue cannot sustain its own overflow after the text or viewport shrinks", async () => {
  const { entryNeedsScrollCue } = await import("./entryScroll");
  assert.equal(entryNeedsScrollCue(0, 600, 547, 610), false, "the cue's own row caused all 53 pixels of overflow");
  assert.equal(entryNeedsScrollCue(0, 700, 547, 610), true, "real lower content remains without the cue");
  assert.equal(entryNeedsScrollCue(153, 700, 547, 610), false, "the bottom has been reached");
});

test("hiding a keyboard-focused cue moves focus to the footer without activating Back or scrolling", async () => {
  const { keepEntryCueFocus } = await import("./entryScroll");
  const focused = {}, calls: unknown[] = [], footer = { tabIndex: 0, focus: (options: unknown) => calls.push(options) };
  const cue = { ownerDocument: { activeElement: focused }, contains: (target: unknown) => target === focused, parentElement: footer } as unknown as HTMLElement;
  keepEntryCueFocus(cue, true); assert.equal(calls.length, 0);
  keepEntryCueFocus(cue, false); assert.deepEqual(calls, [{ preventScroll: true }]);
  assert.equal(footer.tabIndex, -1, "the next Tab goes to the first action");
  calls.length = 0;
  keepEntryCueFocus({ ...cue, contains: () => false } as unknown as HTMLElement, false);
  assert.equal(calls.length, 0, "focus outside the cue is left alone");
});
