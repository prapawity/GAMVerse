type ChairKeyEvent = { code: string; repeat: boolean; isComposing: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean };

/** Only a standalone Shift press changes travel mode. Modifiers, pointer actions and focus changes cancel it. */
export class ChairKey {
  private armed: string | null = null;
  down(event: ChairKeyEvent, blocked: boolean): void {
    const shift = event.code === "ShiftLeft" || event.code === "ShiftRight";
    if (event.repeat) return;
    this.armed = shift && !blocked && !event.isComposing && !event.ctrlKey && !event.altKey && !event.metaKey ? event.code : null;
  }
  up(event: ChairKeyEvent, blocked: boolean): boolean {
    if (event.code !== "ShiftLeft" && event.code !== "ShiftRight") return false;
    const toggle = this.armed === event.code && !blocked && !event.isComposing && !event.ctrlKey && !event.altKey && !event.metaKey;
    this.cancel();
    return toggle;
  }
  cancel(): void { this.armed = null; }
}

/** The server toggles its current state, so quick consecutive presses are preserved through latency. */
export function installChairKey(target: Window, blocked: (event: KeyboardEvent) => boolean, request: () => void): () => void {
  const key = new ChairKey();
  const blockedHere = (event: KeyboardEvent) =>
    (event.code === "ShiftLeft" || event.code === "ShiftRight") &&
    (blocked(event) || Boolean(target.document?.querySelector('[role="dialog"],dialog[open]')));
  const down = (event: KeyboardEvent) => key.down(event, blockedHere(event));
  const up = (event: KeyboardEvent) => { if (key.up(event, blockedHere(event))) { event.preventDefault(); request(); } };
  const cancel = () => key.cancel();
  target.addEventListener("keydown", down, { capture: true });
  target.addEventListener("keyup", up, { capture: true });
  target.addEventListener("pointerdown", cancel, { capture: true });
  target.addEventListener("wheel", cancel, { passive: true, capture: true });
  target.addEventListener("blur", cancel);
  return () => {
    target.removeEventListener("keydown", down, { capture: true });
    target.removeEventListener("keyup", up, { capture: true });
    target.removeEventListener("pointerdown", cancel, { capture: true });
    target.removeEventListener("wheel", cancel, { capture: true });
    target.removeEventListener("blur", cancel);
  };
}
