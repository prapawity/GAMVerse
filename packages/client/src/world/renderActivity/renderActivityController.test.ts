import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { createRenderActivityController } from "./renderActivityController";

function fakeDom() {
  const listeners = new Map<string, () => void>();
  const target = { addEventListener: (name: string, fn: () => void) => listeners.set(name, fn), removeEventListener: (name: string) => listeners.delete(name) };
  const dom = { focused: false, visibility: "visible" };
  Object.assign(globalThis, {
    window: { ...target, setTimeout, clearTimeout, setInterval, clearInterval },
    document: { ...target, hasFocus: () => dom.focused, get visibilityState() { return dom.visibility; } },
  });
  return { dom, fire: (name: string) => listeners.get(name)?.() };
}

test("a throttled loop returns to full rate when focus comes back without a focus event", () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  try {
    const { dom } = fakeDom();
    const controller = createRenderActivityController(() => {});
    assert.equal(controller.current().mode, "throttled");
    dom.focused = true;
    mock.timers.tick(1000);
    assert.equal(controller.current().mode, "full");
    controller.dispose();
  } finally { mock.timers.reset(); }
});

test("showing the page again re-reads focus", () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  try {
    const { dom, fire } = fakeDom();
    dom.visibility = "hidden";
    const controller = createRenderActivityController(() => {});
    assert.equal(controller.current().mode, "paused");
    dom.focused = true;
    dom.visibility = "visible";
    fire("visibilitychange");
    assert.equal(controller.current().mode, "full");
    controller.dispose();
  } finally { mock.timers.reset(); }
});
