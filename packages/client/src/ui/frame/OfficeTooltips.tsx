import { useId, useEffect, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import { HINT_GAP_PX, tooltipPosition } from "./tooltipPosition";
import "./officeTooltips.css";

function hintText(button: HTMLElement) {
  return button.dataset.tooltip || button.querySelector(".k-tool-hint")?.textContent || button.getAttribute("aria-label");
}

/** A single floating layer for controls inside scrollable panels, glass bars and fullscreen. */
export function OfficeTooltips({ frame }: { frame: RefObject<HTMLDivElement | null> }) {
  const id = useId(), tipRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = frame.current, tip = tipRef.current;
    if (!root || !tip) return;
    let active: HTMLElement | null = null;
    const hide = () => {
      if (!active) return;
      const ids = active.getAttribute("aria-describedby")?.split(" ").filter(value => value !== id);
      if (ids?.length) active.setAttribute("aria-describedby", ids.join(" "));
      else active.removeAttribute("aria-describedby");
      active = null;
      tip.hidden = true;
      visibility.disconnect();
      sizes.disconnect();
      changes.disconnect();
    };
    const position = () => {
      if (!active) return;
      const label = hintText(active);
      if (!label || !active.isConnected || active.closest("[inert]")) return hide();
      const button = active.getBoundingClientRect(), viewport = window.visualViewport;
      const left = viewport?.offsetLeft ?? 0, top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth, height = viewport?.height ?? window.innerHeight;
      if (!button.width || !button.height || button.bottom <= top || button.top >= top + height) return hide();
      if (tip.textContent !== label) tip.textContent = label;
      tip.style.maxWidth = "min(18rem, " + (width - 2 * HINT_GAP_PX) + "px)";
      const side = active.matches(".k-rail-item, .f-person-tools-back button") ? "right" : active.matches(".f-profile-button,.f-minimap") ? "left"
        : button.top < top + height / 2 ? "bottom" : "top";
      const point = tooltipPosition(button, tip.getBoundingClientRect(), { left, top, right: left + width, bottom: top + height }, side);
      tip.style.left = point.left + "px";
      tip.style.top = point.top + "px";
    };
    const visibility = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.target === active && !entry.isIntersecting)) hide();
    });
    const sizes = new ResizeObserver(position), changes = new MutationObserver(position);
    const show = (event: Event) => {
      if (event instanceof PointerEvent && event.pointerType === "touch") return;
      const button = event.target instanceof Element ? event.target.closest<HTMLElement>("button, a.k-tool-button") : null;
      if (!button || button === active || !hintText(button)) return;
      if (event.type === "focusin" && !button.matches(":focus-visible")) return;
      hide();
      active = button;
      button.setAttribute("aria-describedby", [button.getAttribute("aria-describedby"), id].filter(Boolean).join(" "));
      tip.hidden = false;
      visibility.observe(button);
      sizes.observe(button);
      sizes.observe(tip);
      changes.observe(button, { attributes: true, attributeFilter: ["aria-label"], characterData: true, subtree: true, childList: true });
      position();
    };
    const leave = (event: PointerEvent | FocusEvent) => {
      if (active?.contains(event.target as Node) && !(event.relatedTarget instanceof Node && active.contains(event.relatedTarget))) hide();
    };
    const controller = new AbortController(), options = { signal: controller.signal, capture: true };
    root.addEventListener("pointerover", show, options);
    root.addEventListener("focusin", show, options);
    root.addEventListener("pointerout", leave, options);
    root.addEventListener("focusout", leave, options);
    root.addEventListener("click", hide, options);
    window.addEventListener("keydown", event => { if (event.key === "Escape") hide(); }, options);
    window.addEventListener("blur", hide, { signal: controller.signal });
    window.addEventListener("scroll", () => {
      if (active === document.activeElement) position();
      else hide();
    }, options);
    window.addEventListener("resize", position, options);
    window.visualViewport?.addEventListener("resize", position, options);
    window.visualViewport?.addEventListener("scroll", position, options);
    return () => { controller.abort(); hide(); };
  }, [frame, id, document.fullscreenElement]);
  return createPortal(<div id={id} ref={tipRef} role="tooltip" className="f-office-tooltip" hidden />, document.fullscreenElement ?? document.body);
}
