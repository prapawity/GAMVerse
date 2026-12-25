import assert from "node:assert/strict";
import test from "node:test";
import { isValidElement } from "react";
import { PanelGuard } from "./PanelGuard";

test("a panel that breaks gives way to a note that can be closed; one that works is left alone", () => {
  const onClose = () => undefined, guard = new PanelGuard({ onClose, children: "panel" });
  assert.equal(guard.render(), "panel");
  guard.state = PanelGuard.getDerivedStateFromError();
  const shown = guard.render();
  assert.ok(isValidElement<{ onClose(): void }>(shown));
  assert.equal(shown.props.onClose, onClose);
});
