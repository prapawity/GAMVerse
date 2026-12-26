import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { entryScrollStepPx, entryNeedsScrollCue, keepEntryCueFocus } from "./entryScroll";

/** A visible way to reach clipped content, without putting anything over the entry buttons. */
export function EntryScrollHint() {
  const say = useWords(), marker = useRef<HTMLDivElement>(null), body = useRef<HTMLElement | null>(null), [more, setMore] = useState(false), [compact, setCompact] = useState(false);
  useLayoutEffect(() => {
    const scroll = marker.current?.closest(".e-card")?.querySelector<HTMLElement>(".e-card-body");
    if (!scroll) return;
    body.current = scroll;
    const media = window.matchMedia("(max-height: 480px)");
    let heightWithoutCuePx = scroll.clientHeight;
    const measure = () => {
      const next = entryNeedsScrollCue(scroll.scrollTop, scroll.scrollHeight, scroll.clientHeight, heightWithoutCuePx);
      keepEntryCueFocus(marker.current!, next);
      setMore(next);
    };
    const measureLayout = () => {
      setCompact(media.matches);
      const cue = marker.current!, footer = cue.parentElement!;
      const ownRowPx = media.matches || cue.hidden ? 0 : cue.getBoundingClientRect().height + (Number.parseFloat(getComputedStyle(footer).rowGap) || 0);
      heightWithoutCuePx = scroll.clientHeight + ownRowPx;
      measure();
    };
    const resize = new ResizeObserver(measureLayout);
    resize.observe(scroll);
    for (const child of scroll.children) resize.observe(child);
    const content = new MutationObserver(measureLayout);
    content.observe(scroll, { childList: true, subtree: true, characterData: true });
    media.addEventListener("change", measureLayout);
    scroll.addEventListener("scroll", measure, { passive: true });
    measureLayout();
    return () => { content.disconnect(); resize.disconnect(); media.removeEventListener("change", measureLayout); scroll.removeEventListener("scroll", measure); body.current = null; };
  }, []);
  return <div ref={marker} className="way-in-scroll" hidden={!more}><Button wide kind="plain" icon="down" word={say(compact ? "wayIn.moreShort" : "wayIn.more")} onPress={() => { const scroll = body.current; scroll?.scrollBy({ top: entryScrollStepPx(scroll.clientHeight), behavior: "auto" }); }} /></div>;
}
