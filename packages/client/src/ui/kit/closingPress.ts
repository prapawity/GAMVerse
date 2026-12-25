/**
 * The press that closes a panel does nothing else: the person does not walk away by it. A press on a button always counts, also while a
 * panel is open, and does not close the panel.
 */
export type PressPlace = Pick<Element, "closest">;
const CONTROLS = "button, a[href], input, select, textarea, label, summary, video[controls], [role=button], [role=switch], [role=slider], [role=menuitem], [contenteditable=true]";
const OTHER_PANELS = "dialog, [role=dialog], [role=alertdialog], [role=menu], [role=listbox], [data-keeps-panel]";
/** Everything that belongs to one press, in the order in which browsers send it. */
const PRESS_EVENTS = ["pointerdown", "touchstart", "mousedown", "pointerup", "touchend", "mouseup", "click", "contextmenu"] as const;
const BEFORE_ALL = { capture: true, passive: false } as const;
/** After letting go the browser sends the click at once; later events belong to a new press. */
const AFTER_LETTING_GO_MS = 50;

export function pressCloses(target: PressPlace, isInPanel: boolean): boolean {
  return !isInPanel && !target.closest(`${CONTROLS}, ${OTHER_PANELS}`);
}

/** Lets nobody else see the rest of the press that has begun. Ends by itself. */
export function swallowPress(page: EventTarget, later: (work: () => void, ms: number) => unknown = setTimeout): void {
  const stop = () => { for (const type of PRESS_EVENTS) page.removeEventListener(type, swallow, BEFORE_ALL); };
  const swallow = (event: Event): void => {
    // A second pointerdown is a new press: the first one ended outside the window.
    if (event.type === "pointerdown") { stop(); return; }
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === "click") stop();
    else if (event.type === "pointerup") later(stop, AFTER_LETTING_GO_MS);
  };
  for (const type of PRESS_EVENTS) page.addEventListener(type, swallow, BEFORE_ALL);
}
