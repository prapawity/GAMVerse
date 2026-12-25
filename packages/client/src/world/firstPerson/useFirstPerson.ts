import { isKeyChord } from "../keyChord";
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { nextLookZoom } from "./lookZoom";
import { OwnToy, type Toy } from "./ownToy";
import { viewKeyAction, type ViewKeyState } from "./viewRules";

const DIALOGS = 'dialog[open], [role="dialog"]:not(.weapon-inventory), [aria-modal="true"]', TYPING = 'input, textarea, select, [contenteditable="true"], [contenteditable=""]';

/**
 * Whether one looks through one's own eyes, how near the picture is, which toy is in the hand and whether the toy box
 * is open. `viewRef` is shared with the office, which sends the walking keys; `onView` tells it when the view changes.
 */
export function useFirstPerson(viewRef: MutableRefObject<boolean>, onToy: (toy: Toy) => void, onView?: (on: boolean) => void) {
  const [view, showView] = useState(false), [toy, showToy] = useState<Toy>(""), [toyBoxOpen, showToyBox] = useState(false), [zoom, showZoom] = useState(0);
  const toyBoxOpenRef = useRef(false), zoomRef = useRef(0), tellRef = useRef(onToy), [ownToy] = useState(() => new OwnToy((next) => { showToy(next); tellRef.current(next); }));
  tellRef.current = onToy;
  viewRef.current = view;
  useEffect(() => () => { viewRef.current = false; }, [viewRef]);
  useEffect(() => { onView?.(view); }, [view, onView]);
  const setToyBox = (open: boolean) => { toyBoxOpenRef.current = open; showToyBox(open); if (open) freeMouse(); };
  const setZoom = (step: number) => { zoomRef.current = step; showZoom(step); };
  const takeToy = (next: Toy) => {
    ownToy.take(next);
    if (!next) freeMouse();
    setToyBox(false);
  };
  const setView = (on: boolean) => {
    // A button that was pressed keeps the keyboard; the next keys belong to the world.
    if (on && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
    viewRef.current = on;
    showView(on);
    setZoom(0);
    ownToy.putAway();
    freeMouse();
    setToyBox(false);
  };
  return { view, toy, ownToy, toyBoxOpen, toyBoxOpenRef, zoom, zoomRef, setView, setToyBox, takeToy, zoomBy: (direction: -1 | 1) => setZoom(nextLookZoom(zoomRef.current, direction)) };
}
export type FirstPersonState = ReturnType<typeof useFirstPerson>;

function freeMouse(): void { if (document.pointerLockElement) document.exitPointerLock(); }

/** V, B and Escape. @returns how to stop listening. */
export function listenForViewKeys(target: Pick<Window, "addEventListener" | "removeEventListener">, state: () => ViewKeyState, act: { toggleView(): void; setToyBox(open: boolean): void }): () => void {
  const answer = (event: KeyboardEvent, typing: boolean, dialogOpen: boolean) => {
    const now = state(), action = viewKeyAction({ code: event.code, key: event.key, repeat: event.repeat, handled: event.defaultPrevented, typing, dialogOpen }, now);
    if (!action) return;
    event.preventDefault();
    if (action === "toggle-toys") act.setToyBox(!now.toyBoxOpen);
    else if (action === "close-toys") act.setToyBox(false);
    else act.toggleView();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (isKeyChord(event)) return;
    const at = event.target as Partial<Element> | null, typing = Boolean(at?.closest?.(TYPING));
    if (event.code !== "Escape") { answer(event, typing, false); return; }
    // A card or menu that is open closes first, also when it hears the key after this one.
    const dialogOpen = Boolean(document.querySelector(DIALOGS));
    setTimeout(() => answer(event, typing, dialogOpen), 0);
  };
  target.addEventListener("keydown", onKeyDown);
  return () => target.removeEventListener("keydown", onKeyDown);
}
