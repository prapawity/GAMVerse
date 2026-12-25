import assert from "node:assert/strict";
import test from "node:test";
import { OrthographicCamera, type BoxGeometry, type Mesh } from "three";
import { groundHeight, wallPieces, type RoomLayout, type RoomLayoutZone } from "@gammyverse/shared";
import { highestGround } from "./surfaces/highestGround";
import { ZoneRoofs } from "./zoneRoofs";
class Element {
  style: Record<string, string> = {};
  children: Element[] = [];
  attributes: Record<string, string> = {};
  textContent = "";
  title = "";
  removed = false;
  clientWidth = 800;
  clientHeight = 600;
  append(...children: Element[]) { this.children.push(...children); }
  replaceChildren(...children: Element[]) { this.children = children; }
  setAttribute(name: string, value: string) { this.attributes[name] = value; }
  remove() { this.removed = true; }
}
test("3D roof rows show left names and right status dots, update status, and reuse unchanged rows", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => new Element() } });
  const host = new Element();
  const zone: RoomLayoutZone = { id: "room", name: "Room", kind: "meeting", x: 0, z: 0, width: 10, depth: 10, color: "#fff" };
  const camera = new OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
  camera.position.z = 10;
  camera.updateMatrixWorld(true);
  const players = [{ x: 0, z: 0, username: "a", displayName: "Alice", status: "available" }];
  const roofs = new ZoneRoofs([zone], host as unknown as HTMLElement, { x: 0, z: 0 });
  try {
    roofs.update([zone], players, camera, true);
    const card = host.children[0];
    const row = card.children[0];
    assert.ok(card.style.cssText.includes("text-align:left"));
    assert.ok(row.style.cssText.includes("justify-content:space-between"));
    assert.equal(row.children[0].textContent, "Alice");
    assert.ok(row.children[1].style.cssText.includes("#2f9e62"));
    assert.equal(row.children[1].attributes["aria-label"], "Available");
    roofs.update([zone], players, camera, true);
    assert.equal(card.children[0], row);
    players[0].status = "do-not-disturb";
    roofs.update([zone], players, camera, true);
    assert.ok(card.children[0].children[1].style.cssText.includes("#dc3545"));
    assert.equal(card.children[0].children[0].textContent, "Alice");
    roofs.update([zone], players, camera, false);
    assert.equal(card.style.display, "none");
    assert.equal(roofs.root.children[0].visible, true, "hiding roster cards keeps the roof covered");
    roofs.update([zone], players, camera, true);
    assert.equal(card.style.display, "block", "roster returns when the 3D view resumes");
    roofs.update([], players, camera, true);
    assert.equal(card.children.length, 0);
    assert.equal(card.style.display, "none");
  } finally {
    roofs.dispose();
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  assert.equal(host.children[0].removed, true);
});

test("roster layout reads host dimensions once even with several occupied rooms", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => new Element() } });
  const host = new Element();
  let widths = 0, heights = 0;
  Object.defineProperties(host, { clientWidth: { get() { widths++; return 800; } }, clientHeight: { get() { heights++; return 600; } } });
  const zones: RoomLayoutZone[] = [0, 1, 2].map(i => ({ id: `room-${i}`, name: "Room", kind: "meeting", x: i, z: 0, width: 10, depth: 10, color: "#fff" }));
  const camera = new OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
  camera.position.z = 10; camera.updateMatrixWorld(true);
  const roofs = new ZoneRoofs(zones, host as unknown as HTMLElement, { x: 0, z: 0 });
  try {
    roofs.update(zones, [{ x: 0, z: 0, username: "a", displayName: "Alice" }], camera, true);
    assert.equal(widths, 1);
    assert.equal(heights, 1);
  } finally {
    roofs.dispose();
    if (original) Object.defineProperty(globalThis, "document", original); else Reflect.deleteProperty(globalThis, "document");
  }
});

test("the roof of a room lies on its walls, on a hill as well as over a stage in the middle", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => new Element() } });
  const room: RoomLayoutZone = { id: "room", name: "Room", kind: "meeting", x: 3, z: 0, width: 8, depth: 6, color: "#fff" };
  const wall = (id: string, axis: "horizontal" | "vertical", x: number, z: number, length: number) => ({ id: `room-wall-${id}`, axis, x, z, length, thickness: 0.2, height: 2.4 });
  const walls = [wall("n", "horizontal", 3, -3, 8), wall("s", "horizontal", 3, 3, 8), wall("w", "vertical", -1, 0, 6), wall("e", "vertical", 7, 0, 6)];
  try {
    for (const [wallsEndAtM, floor] of [[3.4, { width: 10, depth: 8, look: "slabs", rise: 1 }], [2.4, { width: 3, depth: 2, look: "parquet", rise: 0.5 }]] as const) {
      const layout: RoomLayout = { version: 1, dimensions: { width: 40, depth: 40 }, ground: { look: "grass" }, floors: [{ id: "floor", x: 3, z: 0, ...floor }], props: [], zones: [room], walls, doors: [] };
      assert.ok(wallPieces(layout).every(({ groundM, height }) => groundM + height === wallsEndAtM));
      const roofs = new ZoneRoofs([room], new Element() as unknown as HTMLElement, { x: 0, z: 0 }, walls, highestGround(layout, groundHeight(layout)));
      for (const roof of roofs.root.children as Mesh<BoxGeometry>[]) assert.ok(Math.abs(roof.position.y - roof.geometry.parameters.height / 2 - wallsEndAtM) < 1e-9, `${floor.look}: ${roof.position.y}`);
      roofs.dispose();
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original); else Reflect.deleteProperty(globalThis, "document");
  }
});
