import assert from "node:assert/strict";
import { test } from "node:test";
import { SpriteOrders } from "./spriteOrders";
import { spriteKey, type SpriteOrder } from "./spritePixels";

const thing = (id: string): SpriteOrder => ({ id, quarter: 0, flat: false });
function open() {
  const done = new Set<string>(), orders = new SpriteOrders((key) => done.has(key), 60);
  const frame = (missed: Record<string, number>) => { orders.startFrame(); for (const [id, away] of Object.entries(missed)) orders.miss(thing(id), away); orders.endFrame(); };
  const arrive = (id: string) => { done.add(spriteKey(thing(id))); orders.delivered(spriteKey(thing(id))); };
  const all = () => { const ids: string[] = []; for (let next = orders.next(); next; next = orders.next()) ids.push(next.id); return ids; };
  return { orders, frame, arrive, all };
}

test("what is on the screen comes first, from the middle outward, and then the rest of the map", () => {
  const { orders, frame, all } = open();
  orders.prepare([thing("pond"), thing("tree"), thing("shop")]);
  frame({ tree: 300, desk: 20, lamp: 120 });
  assert.deepEqual(all(), ["desk", "lamp", "tree", "pond", "shop"]);
});

test("things that leave the screen lose their turn to those that came into sight", () => {
  const { orders, frame, all } = open();
  frame({ old: 10, both: 50 });
  frame({ new: 40, both: 5 });
  assert.deepEqual(all(), ["both", "new"]);
  orders.prepare([thing("old")]);
  assert.deepEqual(all(), ["old"]);
});

test("a thing seen twice counts where it is nearest, and is ordered once also while it is painted", () => {
  const { orders, frame, all } = open();
  orders.startFrame();
  for (const [id, away] of [["far", 80], ["twice", 200], ["twice", 10]] as const) orders.miss(thing(id), away);
  orders.endFrame();
  assert.deepEqual(all(), ["twice", "far"]);
  frame({ twice: 10, far: 80 });
  assert.deepEqual(all(), []);
});

test("a busy thread gets a second order only for what somebody waits for", () => {
  const { orders, frame } = open();
  orders.prepare([thing("rest")]);
  assert.equal(orders.next(true), undefined);
  frame({ seen: 1 });
  assert.equal(orders.next(true)?.id, "seen");
  assert.equal(orders.next()?.id, "rest");
});

test("the map is drawn again for pictures that it missed, not too often, and not for those made ready for later", () => {
  const { orders, frame, arrive, all } = open();
  orders.prepare([thing("rest")]);
  frame({ a: 1, b: 2 });
  all();
  arrive("rest");
  assert.equal(orders.redrawDue(1000), false);
  arrive("a");
  assert.equal(orders.redrawDue(1000), true);
  assert.equal(orders.redrawDue(1010), false, "it was just drawn");
  arrive("b");
  assert.equal(orders.redrawDue(1010), false, "too soon");
  assert.equal(orders.redrawDue(1060), true);
});
