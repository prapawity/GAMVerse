import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { pressCloses, swallowPress } from "./closingPress";
import { EscapeStack } from "./escape";
import { focusAfterClosing } from "./focusOrder";

const FIRST_FOCUS = "[data-first-focus]", TITLE = "[data-panel-title]";
/** One for all panels and questions of the app. */
const escape = new EscapeStack();
let listening = false;

/** What opens takes the focus, Esc closes it, and the focus returns to where it was. */
export function useOpened(part: RefObject<HTMLElement | null>, onClose: () => void): void {
  const close = useRef(onClose);
  useLayoutEffect(() => { close.current = onClose; });
  useLayoutEffect(() => {
    const opener = document.activeElement;
    (part.current?.querySelector<HTMLElement>(FIRST_FOCUS) ?? part.current?.querySelector<HTMLElement>(TITLE))?.focus({ preventScroll: true });
    if (!listening) { listening = true; window.addEventListener("keydown", escape.press); }
    const forget = escape.add(() => close.current());
    const opened = part.current;
    return () => {
      forget();
      const focus = document.activeElement, back = focusAfterClosing({ inPanel: Boolean(opened?.contains(focus)), onNothing: !focus || focus === document.body }, opener instanceof HTMLElement && opener.isConnected && opener !== document.body);
      if (back === "opener") (opener as HTMLElement).focus({ preventScroll: true });
    };
  }, [part]);
}

/** A press on free ground beside the panel closes it, and does nothing else. */
export function useClosingPress(part: RefObject<HTMLElement | null>, onClose: () => void, active = true): void {
  const close = useRef(onClose);
  useLayoutEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!active) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !pressCloses(event.target, Boolean(part.current?.contains(event.target)))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      swallowPress(window);
      close.current();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [part, active]);
}
