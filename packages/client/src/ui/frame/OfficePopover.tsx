import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { PanelName } from "./frameState";
import "./officePopover.css";

const GAP_PX = 8;
const triggers = {
  me: ".f-me",
  react: '[data-tool="react"]',
  talk: '[data-tool="inTalk"]',
  menu: '[data-tool="menu"]',
  profile: ".f-profile-button",
};

export type Popup = keyof typeof triggers;
export function isPopup(name: PanelName | null): name is Popup {
  return name !== null && Object.hasOwn(triggers, name);
}

/** Follow the live trigger, including when the dock wraps or changes with permissions. */
export function OfficePopover({ name, children }: { name: Popup; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const popup = ref.current!, area = popup.parentElement!, frame = area.closest(".f-frame")!;
    const place = () => {
      const bounds = area.getBoundingClientRect();
      const source = frame.querySelector<HTMLElement>(triggers[name])?.getBoundingClientRect();
      const button = source?.width ? source : null;
      const centered = (button ? button.left + button.width / 2 - bounds.left : bounds.width / 2) - popup.offsetWidth / 2;
      const top = name === "profile" || name === "menu";
      const fromRight = name === "profile";
      const free = area.querySelector(".f-free")?.getBoundingClientRect();
      const limit = free && !frame.classList.contains("is-phone") ? free.right - bounds.left : bounds.width;
      const x = fromRight && button ? button.right - bounds.left - popup.offsetWidth : top ? GAP_PX : centered;
      const y = top && button ? (fromRight ? button.bottom + GAP_PX : button.top) - bounds.top : top ? GAP_PX : bounds.height - popup.offsetHeight - GAP_PX;
      const edge = (value: number, max: number) => Math.max(GAP_PX, Math.min(value, max - GAP_PX));
      popup.style.left = edge(x, limit - popup.offsetWidth) + "px";
      popup.style.top = edge(y, bounds.height - popup.offsetHeight) + "px";
    };
    const observer = new ResizeObserver(place);
    for (const part of [area, popup, ...frame.querySelectorAll(".f-free, .f-media-dock, .f-context, .k-rail, .f-top")]) observer.observe(part);
    frame.addEventListener("scroll", place, true);
    place();
    return () => {
      observer.disconnect();
      frame.removeEventListener("scroll", place, true);
    };
  }, [name]);
  return <div ref={ref} className="f-popover" data-popup={name}>{children}</div>;
}
