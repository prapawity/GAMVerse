import { Children, isValidElement, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useWords } from "../words/useWords";
import { IconButton } from "./IconButton";
import { keepEntry, pageStarts, pageView, type Kept, type KeptEntry, type PageView } from "./paging";

const same = (a: PageView | null, b: PageView) => a !== null && a.page === b.page && a.pages === b.pages && a.from === b.from && a.to === b.to && a.all === b.all;

interface PagesProps { children: ReactNode; look?: "rows" | "tiles"; count?: "rows" | "pages"; columns?: number; keep?: KeptEntry | null }

/**
 * Shows as many whole rows as there is room for, and the buttons to turn the page. No scrollbar, no half rows.
 * look "tiles": pictures side by side. count "pages": says "Page 2 of 3" for parts that nobody counts. keep: the entry that is brought
 * into view when it is chosen, opens or closes.
 */
export function Pages({ children, look = "rows", count = "rows", columns = 2, keep = null }: PagesProps) {
  const say = useWords(), list = useRef<HTMLDivElement>(null), turner = useRef<HTMLElement>(null), entries = Children.toArray(children), all = entries.length;
  const [view, setView] = useState<PageView | null>(null), [first, setFirst] = useState(0), [room, setRoom] = useState(""), kept = useRef<Kept | null>(null);
  const keptId = keep?.id ?? null, keptAt = keep?.at ?? -1;

  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    const watch = new ResizeObserver(() => { const parent = box.parentElement!; setRoom(`${parent.clientWidth}x${parent.clientHeight} ${getComputedStyle(document.documentElement).fontSize}`); });
    watch.observe(box.parentElement!);
    return () => watch.disconnect();
  }, []);

  // Measured with all entries shown, before the browser paints; then only the page stays.
  useLayoutEffect(() => {
    const box = list.current, bar = turner.current;
    if (!box || !bar) return;
    const rows = [...box.children] as HTMLElement[];
    for (const row of rows) row.hidden = false;
    const measure = () => { const top = box.getBoundingClientRect().top; return pageStarts(rows.map((row) => { const place = row.getBoundingClientRect(); return { top: place.top - top, bottom: place.bottom - top }; }), box.clientHeight - 2 * (Number.parseFloat(getComputedStyle(box).paddingTop) || 0) - 1); };
    bar.hidden = true;
    let starts = measure();
    // The buttons need room themselves.
    if (starts.length > 1) { bar.hidden = false; starts = measure(); }
    kept.current = keepEntry(kept.current, keptId !== null && rows[keptAt] ? { id: keptId, heightPx: rows[keptAt].getBoundingClientRect().height } : null);
    const wanted = kept.current?.holds ? keptAt : first;
    if (wanted !== first) setFirst(wanted);
    const next = pageView(starts, all, wanted);
    rows.forEach((row, at) => { row.hidden = at < next.from || at >= next.to; });
    setView((now) => same(now, next) ? now : next);
  }, [children, all, first, room, keptId, keptAt]);

  const turn = (by: 1 | -1) => {
    if (!view) return;
    if (kept.current) kept.current = { ...kept.current, holds: false };
    setFirst(by > 0 ? view.to : Math.max(0, view.from - 1));
  };
  return <div className="k-pages">
    <div ref={list} className={`k-page is-${look}`} style={look === "tiles" ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}>{entries.map((entry, at) => <div key={isValidElement(entry) ? entry.key : at} className="k-page-entry">{entry}</div>)}</div>
    <nav ref={turner} className="k-page-turner" aria-label={view ? say("pages.page", { page: view.page + 1, all: view.pages }) : undefined}>
      <IconButton icon="left" word={say("pages.previous")} stopped={view?.page === 0} onPress={() => turn(-1)} />
      <p role="status">{view && (count === "pages" ? say("pages.page", { page: view.page + 1, all: view.pages }) : say("pages.rows", { from: view.from + 1, to: view.to, all }))}</p>
      <IconButton icon="right" word={say("pages.next")} stopped={view ? view.page === view.pages - 1 : false} onPress={() => turn(1)} />
    </nav>
  </div>;
}
