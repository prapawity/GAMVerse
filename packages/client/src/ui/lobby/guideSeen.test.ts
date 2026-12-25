import assert from "node:assert/strict";
import test from "node:test";
import { guideWasSeen, rememberGuideSeen } from "./guideSeen";

const shelf = (kept: Record<string, string> = {}) => ({ kept, store: () => ({ getItem: (key: string) => kept[key] ?? null, setItem: (key: string, value: string) => { kept[key] = value; } }) });

test("the guide comes once for each person, also when they closed the earlier one", () => {
  const { kept, store } = shelf();
  assert.equal(guideWasSeen("Somsri", store), false);
  rememberGuideSeen("Somsri ", store);
  assert.deepEqual(kept, { "gammyverse.tutorial.seen.v2.somsri.lobby": "1" });
  assert.deepEqual([guideWasSeen("somsri", store), guideWasSeen("manee", store)], [true, false]);
  assert.equal(guideWasSeen("Manee", shelf({ "gammyverse.tutorial.dismissed.v1.manee.lobby": "1" }).store), true);
});

test("a browser that keeps nothing shows the guide and does not fail", () => {
  const closed = () => { throw new Error("no storage"); };
  assert.equal(guideWasSeen("somsri", closed), false);
  assert.doesNotThrow(() => rememberGuideSeen("somsri", closed));
});
