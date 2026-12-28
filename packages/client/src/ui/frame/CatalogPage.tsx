import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { IconButton } from "../kit/IconButton";
import { useWords } from "../words/useWords";
import { catalogPage, CATALOG_INITIAL_ITEMS, CATALOG_MAX_ITEMS, CATALOG_TILE_HEIGHT_PX, CATALOG_GAP_PX } from "./catalogPaging";

/** Only the visible batch creates preview components or Three.js resources. */
export function CatalogPage<T extends { id: string }>({ items, columns, resetKey, render }: { items: readonly T[]; columns: number; resetKey: string; render(item: T): ReactNode }) {
  const say = useWords(), grid = useRef<HTMLDivElement>(null);
  const [capacity, setCapacity] = useState(CATALOG_INITIAL_ITEMS), [requested, setPage] = useState({ key: resetKey, page: 0 });
  const view = catalogPage(items.length, capacity, requested.key === resetKey ? requested.page : 0);
  useLayoutEffect(() => {
    setPage({ key: resetKey, page: view.page });
    if (grid.current) grid.current.scrollTop = 0;
  }, [resetKey, view.page]);
  useLayoutEffect(() => {
    const box = grid.current;
    if (!box) return;
    const measure = () => {
      const fontRatio = Math.max(1, parseFloat(getComputedStyle(document.documentElement).fontSize) / 16);
      const height = CATALOG_TILE_HEIGHT_PX * fontRatio;
      const rows = Math.max(1, Math.floor((box.clientHeight + CATALOG_GAP_PX) / (height + CATALOG_GAP_PX)));
      setCapacity(Math.min(CATALOG_MAX_ITEMS, rows * columns));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    measure();
    return () => observer.disconnect();
  }, [columns]);
  return <div className="k-pages f-catalog-pages">
    <div ref={grid} className="k-page is-tiles" style={{gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`}}>
      {items.slice(view.from, view.to).map(item => <div className="k-page-entry" key={item.id}>{render(item)}</div>)}
    </div>
    <nav className="k-page-turner" aria-label={say("pages.page", {page: view.page + 1, all: view.pages})}>
      <IconButton icon="left" word={say("pages.previous")} stopped={view.page === 0} onPress={() => setPage({key:resetKey,page:view.page-1})} />
      <p role="status">{say("pages.rows", {from: view.from + 1, to:view.to, all:items.length})}</p>
      <IconButton icon="right" word={say("pages.next")} stopped={view.page === view.pages - 1} onPress={() => setPage({key:resetKey,page:view.page+1})} />
    </nav>
  </div>;
}
