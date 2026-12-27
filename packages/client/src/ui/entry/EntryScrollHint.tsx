import { useLayoutEffect, useRef, useState } from "react";
import { IconButton } from "../kit/IconButton";
import { useWords } from "../words/useWords";
import { entryScrollStepPx, entryNeedsScrollCue, keepEntryCueFocus } from "./entryScroll";

/** A visible way to reach clipped content, without putting anything over the entry buttons. */
export function EntryScrollHint() {
  const say = useWords(), marker = useRef<HTMLDivElement>(null), body = useRef<HTMLElement | null>(null), [more, setMore] = useState(false);
  useLayoutEffect(() => {
    const scroll = marker.current?.closest(".e-card")?.querySelector<HTMLElement>(".e-card-body");
    if (!scroll) return;
    body.current = scroll;
    const measure = () => {
      const next = entryNeedsScrollCue(scroll.scrollTop, scroll.scrollHeight, scroll.clientHeight, scroll.clientHeight);
      keepEntryCueFocus(marker.current!, next);
      setMore(next);
    };
    const resize = new ResizeObserver(measure);
    resize.observe(scroll);
    for (const child of scroll.children) resize.observe(child);
    const content = new MutationObserver(measure);
    content.observe(scroll, { childList: true, subtree: true, characterData: true });
    scroll.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => { content.disconnect(); resize.disconnect(); scroll.removeEventListener("scroll", measure); body.current = null; };
  }, []);
  return <div ref={marker} className="way-in-scroll" hidden={!more}><IconButton icon="down" word={say("wayIn.more")} onPress={() => { const scroll = body.current; scroll?.scrollBy({ top: entryScrollStepPx(scroll.clientHeight), behavior: "auto" }); }} /></div>;
}
