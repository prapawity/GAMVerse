import { useLayoutEffect, useRef, type RefObject } from "react";
import { barFit } from "./barFit";

/** Below this width (px) the bar is the two-line bar of a phone, see the end of parts.css. */
const PHONE_WIDTH_PX = 800;

/** The distance between two buttons (px, --s2 in tokens.css); it stays, however small the bar is drawn. */
const GAP_PX = 8;

/** Letters and edges drawn smaller are not smaller by exactly the same share; this much of the width stays free for it. */
const ROUNDING_SHARE = 0.01;

const lettersNow = (): number => Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--k")) || 1;

/** A part that gives way counts with its least width only, so its words never change the size of the buttons. */
const widthOf = (part: Element): number => part.matches("[data-gives-way]") ? Number.parseFloat(getComputedStyle(part).minWidth) || 0 : part.getBoundingClientRect().width;

function fit(bar: HTMLElement): void {
  bar.style.removeProperty("--fit");
  if (window.innerWidth <= PHONE_WIDTH_PX) return;
  bar.style.flexWrap = "nowrap";
  const { paddingLeft, paddingRight } = getComputedStyle(bar), gaps = GAP_PX * (bar.children.length - 1);
  const parts = [...bar.children].reduce((sum, part) => sum + widthOf(part), 0);
  const needed = Number.parseFloat(paddingLeft) + parts + gaps + Number.parseFloat(paddingRight);
  const share = barFit(bar.clientWidth * (1 - ROUNDING_SHARE), needed, lettersNow(), gaps);
  bar.style.flexWrap = "";
  if (share < 1) bar.style.setProperty("--fit", String(share));
}

/** Keeps the bar in one line when the letters are large. It measures only when its width, its words or the letters changed. */
export function useBarFit(): RefObject<HTMLElement | null> {
  const bar = useRef<HTMLElement>(null), measured = useRef("");
  const look = (again = false) => {
    if (!bar.current) return;
    const now = `${window.innerWidth} ${bar.current.parentElement?.clientWidth} ${lettersNow()} ${bar.current.textContent}`;
    if (!again && now === measured.current) return;
    measured.current = now;
    fit(bar.current);
  };
  useLayoutEffect(() => look());
  useLayoutEffect(() => {
    const watch = new ResizeObserver(() => look());
    if (bar.current) watch.observe(bar.current);
    const fontCame = () => look(true);
    document.fonts.addEventListener("loadingdone", fontCame);
    return () => { watch.disconnect(); document.fonts.removeEventListener("loadingdone", fontCame); };
  }, []);
  return bar;
}
