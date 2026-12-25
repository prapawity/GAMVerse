import assert from "node:assert/strict";
import test from "node:test";
import { Mesh, PerspectiveCamera, Scene, Vector3 } from "three";
import type { RoomLayout } from "@gammyverse/shared";
import { WorldSocialOverlay } from "./WorldSocialOverlay";

class FakeElement {
  style: Record<string, string> = {}; children: FakeElement[] = []; textContent = ""; className = ""; hidden = false; clientWidth = 800; clientHeight = 600;
  append(child: FakeElement) { this.children.push(child); }
  animate() {}
  remove() {}
}

test("on a hill the ring around a usable thing lies on the ground, and labels keep their distance from the feet", () => {
  const before = globalThis.document;
  Object.assign(globalThis, { document: { createElement: () => new FakeElement() } });
  try {
    const host = new FakeElement(), scene = new Scene(), overlay = new WorldSocialOverlay(host as unknown as HTMLElement, scene), camera = new PerspectiveCamera(50, 800 / 600, 0.1, 100);
    camera.position.set(20, 8, 32); camera.lookAt(20, 2, 20); camera.updateMatrixWorld(true);
    const board = { id: "board", asset: "vx-desk-dual-birch", x: 1, z: 0, width: 1, depth: 1, rotation: 0, collision: true, interaction: { kind: "note", title: "Plan", text: "Plan" } };
    const layout = { version: 1, props: [board], zones: [], walls: [], doors: [] } as unknown as RoomLayout;
    const topPx = (x: number, y: number, z: number) => ((1 - new Vector3(x, y, z).project(camera).y) * 600) / 2;
    for (const groundM of [0, 0.156, 2]) {
      overlay.frame({ camera, players: new Map([["me", { x: 0, z: 0, handRaised: true }]]), decorations: [], localId: "me", layout, offsetX: 20, offsetZ: 20, heightAt: (x) => (x >= 20 ? groundM : 9), visible: true, nowMs: 0 });
      const ring = scene.children.find((child) => child instanceof Mesh)!, tops = host.children[0]!.children.map((label) => Number.parseFloat(label.style.top!));
      assert.ok(ring.visible && ring.position.y > groundM + 0.02 && ring.position.y < groundM + 0.1, `the ring is at ${ring.position.y} m`);
      assert.ok(Math.abs(tops[0]! - topPx(20, groundM + 3, 20)) < 0.01 && Math.abs(tops[1]! - topPx(21, groundM + 1, 20)) < 0.01, `labels at ${tops} px`);
    }
    overlay.dispose();
  } finally { Object.assign(globalThis, { document: before }); }
});
