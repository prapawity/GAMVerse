import { useLayoutEffect, type RefObject } from "react";

const COMPOSER_LOW_HEIGHT_PX = 520;
const UNZOOMED_MAX_SCALE = 1.01;
/** Mobile keyboards can shrink the visible viewport without resizing the page. */
export function useCompactComposerViewport(frame: RefObject<HTMLElement | null>, enabled: boolean): void {
  useLayoutEffect(() => {
    const element = frame.current;
    if (!element || !enabled) return;
    const viewport = window.visualViewport;
    const update = () => {
      const heightPx = Math.floor(viewport?.height ?? window.innerHeight);
      const unzoomed = (viewport?.scale ?? 1) <= UNZOOMED_MAX_SCALE;
      element.toggleAttribute("data-low-viewport", unzoomed && heightPx > 0 && heightPx <= COMPOSER_LOW_HEIGHT_PX);
      element.style.setProperty("--composer-viewport-height", `${heightPx}px`);
      element.style.setProperty("--composer-viewport-top", `${viewport?.offsetTop ?? 0}px`);
    };
    update();
    window.addEventListener("resize", update);
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("resize", update);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      element.removeAttribute("data-low-viewport");
      element.style.removeProperty("--composer-viewport-height");
      element.style.removeProperty("--composer-viewport-top");
    };
  }, [frame, enabled]);
}
