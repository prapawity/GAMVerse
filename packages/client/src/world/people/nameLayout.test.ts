import assert from "node:assert/strict";
import test from "node:test";
import { fitName, layoutNames, type NameCandidate } from "./nameLayout";

const viewport = { widthPx: 800, heightPx: 600 };
function candidate(sessionId: string, xPx = 400): NameCandidate {
  return { sessionId, text: sessionId, xPx, topPx: 250, widthPx: 100, heightPx: 20, local: false, speaking: false, handRaised: false };
}
test("people who stand together keep their names: the next ones move up", () => {
  const crowd = ["a", "b", "c", "d"].map((id) => candidate(id)), placed = layoutNames(crowd, viewport);
  assert.deepEqual(placed.map(item => item.sessionId), ["a", "b", "c", "d"]);
  assert.deepEqual(placed.map(item => item.topPx), [250, 227, 204, 181]);
});
test("in a dense crowd the own name, speakers and raised hands come first, with deterministic ties", () => {
  const crowd = Array.from({ length: 9 }, (_, i) => candidate(`p${i}`));
  const local = { ...candidate("z"), local: true }, speaker = { ...candidate("speaker"), speaking: true }, raised = { ...candidate("raised"), handRaised: true };
  assert.deepEqual(layoutNames([...crowd, raised, speaker, local], viewport).map(item => item.sessionId), ["z", "speaker", "raised", "p0"]);
  assert.deepEqual(layoutNames([...crowd].reverse(), viewport), layoutNames(crowd, viewport));
});
test("separated names stay visible, edge names stay bounded and offscreen names are culled", () => {
  const result = layoutNames([candidate("left", 5), candidate("right", 795), candidate("outside", -200)], viewport);
  assert.equal(result.length, 2);
  for (const label of result) {
    assert.ok(label.leftPx >= 0);
    assert.ok(label.leftPx + label.widthPx <= viewport.widthPx);
  }
});
test("names cannot cover avatar obstacles and very long Unicode names use an ellipsis", () => {
  const names = layoutNames([candidate("hidden")], viewport, [{ leftPx: 360, topPx: 0, widthPx: 80, heightPx: 275 }]);
  assert.equal(names.length, 0);
  const measure = (text: string) => Array.from(text).length * 10;
  const text = fitName("Alice 👩🏽‍💻 Engineering", 80, measure);
  assert.ok(text.endsWith("…"));
  assert.ok(measure(text) <= 80);
  assert.equal(fitName("Alice", 80, measure), "Alice");
});
