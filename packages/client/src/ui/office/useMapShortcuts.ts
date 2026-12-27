import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { FrameStore } from "../frame/frameStore";
import type { FrameWishes } from "../frame/frameWishes";
import type { FrameUi } from "./useFrameUi";
import {
  mapShortcutBlocked,
  deskShortcut,
  isMapShortcutCode,
  mapShortcut,
} from "./mapShortcuts";

type Options = {
  store: FrameStore;
  wishes: FrameWishes;
  tell: FrameUi["tell"];
  available: boolean;
};
export function useMapShortcuts(options: Options): () => void {
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });
  const goHome = useCallback(() => {
    const now = latest.current,
      state = now.store.get();
    if (!now.available) return;
    const request = deskShortcut(state.me.hasDesk, state.me.atDesk);
    if (request === "go") {
      now.wishes.goToMyDesk();
    } else
      now.tell([request === "missing" ? "shortcut.noDesk" : "shortcut.atDesk"]);
  }, []);
  useEffect(() => {
    const held = new Set<string>();
    const down = (event: KeyboardEvent) => {
      if (!isMapShortcutCode(event.code) || !mapShortcut(event, false)) return;
      const now = latest.current,
        state = now.store.get();
      const blocked = mapShortcutBlocked({
        available: now.available,
        panelOpen: state.open !== null,
        wholeMap: state.map.whole,
        furnishing: state.furnish !== null,
        largeView: state.large !== null,
        sharing: Boolean(state.shared?.shown),
        hasDialog: Boolean(
          document.querySelector(
            '[role="dialog"],dialog[open],[aria-modal="true"]',
          ),
        ),
        target: event.target instanceof Element ? event.target : null,
        focus: document.activeElement,
      });
      const action = mapShortcut(event, blocked || held.has(event.code));
      if (!action) return;
      held.add(event.code);
      event.preventDefault();
      if (action === "desk") {
        goHome();
      } else if (action === "center") now.wishes.backToMe();
      else now.wishes.open(action);
    };
    const up = (event: KeyboardEvent) => held.delete(event.code),
      clear = () => held.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, [goHome]);
  return goHome;
}
