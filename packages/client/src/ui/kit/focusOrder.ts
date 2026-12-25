/** Which part gets the focus next. Pure; the parts do what it says. */
const FORWARD = ["ArrowRight", "ArrowDown"], BACKWARD = ["ArrowLeft", "ArrowUp"];

/** Arrow keys walk through answers and rail items in a circle and leave out what cannot be used; null: not a key for us. */
export function nextInRow(key: string, at: number, usable: readonly boolean[]): number | null {
  const step = FORWARD.includes(key) ? 1 : BACKWARD.includes(key) ? -1 : 0, count = usable.length;
  if (key === "Home" || key === "End") {
    const found = key === "Home" ? usable.indexOf(true) : usable.lastIndexOf(true);
    return found < 0 ? null : found;
  }
  if (step === 0) return null;
  for (let moved = 1; moved <= count; moved += 1) {
    const next = (at + step * moved + count * moved) % count;
    if (usable[next]) return next;
  }
  return null;
}

/** Only one answer of a row stands in the order of the Tab key: the chosen one, else the first that can be used. */
export function tabStop(chosen: number, usable: readonly boolean[]): number {
  return chosen >= 0 && usable[chosen] ? chosen : usable.indexOf(true);
}

/**
 * Where the focus goes when a panel is gone. It returns to the button that opened it, but it is never taken away from something
 * the person has pressed in the meantime.
 */
export function focusAfterClosing(focus: { inPanel: boolean; onNothing: boolean }, openerStillThere: boolean): "opener" | "leave" {
  return (focus.inPanel || focus.onNothing) && openerStillThere ? "opener" : "leave";
}
