import assert from "node:assert/strict";
import test from "node:test";
import { focusReturn } from "./drawerFocus";

function stand(inDrawer: boolean) {
  const seen: string[] = [], drawer = { open: true };
  const opener = { isConnected: true, focus: () => { seen.push("opener"); }, closest: () => inDrawer ? { classList: { contains: () => drawer.open } } : null };
  const page = { querySelector: (selector: string) => selector.includes(".right-character-tab") ? { focus: () => { seen.push("drawer button"); } } : null };
  return { seen, drawer, opener, back: focusReturn(opener, page) };
}

test("a closed dialog gives the focus back to its opener", () => {
  const plain = stand(false); plain.back();
  const kept = stand(true); kept.back();
  assert.deepEqual([plain.seen, kept.seen], [["opener"], ["opener"]]);
});

test("when the drawer with the opener has closed, its button gets the focus", () => {
  const closing = stand(true); closing.drawer.open = false; closing.back();
  const gone = stand(true); gone.opener.isConnected = false; gone.back();
  assert.deepEqual([closing.seen, gone.seen], [["drawer button"], ["drawer button"]]);
});

test("an opener that is gone from elsewhere, or none, moves nothing", () => {
  const gone = stand(false); gone.opener.isConnected = false; gone.back();
  focusReturn(null, { querySelector: () => null })();
  assert.deepEqual(gone.seen, []);
});
