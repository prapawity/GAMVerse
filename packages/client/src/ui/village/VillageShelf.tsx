import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  VILLAGE_SHELF_NAME,
  type VillageShelf as Shelf,
} from "@gammyverse/shared";
import { Button, Icon, SearchField } from "../kit";
import { PropThumbnail } from "../PropThumbnail";
import { villageShelfRows } from "./villageShelfRows";
import { useWords } from "../words/useWords";
import { useShownSettings } from "../../settings/browserSettings";

const SHELF_PAGE_SIZE_ITEMS = 12;
export function VillageShelf({
  shelf,
  busy,
  unknown,
  place,
}: {
  shelf: Shelf;
  busy: boolean;
  unknown: boolean;
  place(id: string, name: string): void;
}) {
  const say = useWords(),
    { language } = useShownSettings(),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1);
  const pageHeading = useRef<HTMLParagraphElement>(null),
    pageChanged = useRef(false);
  const turn = (next: number) => {
    pageChanged.current = true;
    setPage(next);
  };
  const rows = useMemo(
    () =>
      villageShelfRows(
        shelf.items,
        language,
        say("village.unknownItem"),
        search,
      ),
    [shelf, language, say, search],
  );
  const pages = Math.max(1, Math.ceil(rows.length / SHELF_PAGE_SIZE_ITEMS)),
    current = Math.min(page, pages);
  useLayoutEffect(() => {
    if (!pageChanged.current) return;
    pageChanged.current = false;
    pageHeading.current?.focus({ preventScroll: true });
    pageHeading.current?.scrollIntoView({ block: "start" });
  }, [current]);
  return (
    <section className="calm-part village-shelf">
      <h4>{VILLAGE_SHELF_NAME}</h4>
      <p>{say("village.shelfEnglish")}</p>
      <p>{say("village.shelfCount", { count: shelf.items.length })}</p>
      <p>{say("village.shelfHelp")}</p>
      <p>{say("village.placeHelp")}</p>
      {shelf.items.length > 0 && (
        <SearchField
          label={say("village.shelfSearch")}
          hint={say("village.shelfSearchHint")}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
      )}
      {pages > 1 && (
        <p ref={pageHeading} tabIndex={-1} role="status" aria-live="polite">
          {say("pages.page", { page: current, all: pages })}
        </p>
      )}
      {rows.length === 0 ? (
        <p>{say(search ? "village.noResults" : "village.shelfEmpty")}</p>
      ) : (
        <ul className="calm-list village-shelf-list">
          {rows
            .slice(
              (current - 1) * SHELF_PAGE_SIZE_ITEMS,
              current * SHELF_PAGE_SIZE_ITEMS,
            )
            .map(
              ({
                prop,
                definition,
                label,
                title,
                visibleAsset,
                placeable,
                displayName,
              }) => (
                <li key={prop.id}>
                  <div className="village-shelf-item">
                    {definition ? (
                      <PropThumbnail
                        item={definition}
                        preview={definition.preview}
                      />
                    ) : (
                      <Icon name="menu" />
                    )}
                    <strong>{label}</strong>
                    {title && <span>{title}</span>}
                    {!definition && visibleAsset && <code>{visibleAsset}</code>}
                  </div>
                  {placeable ? (
                    <Button
                      word={say("village.place")}
                      label={say("village.placeNamed", { name: displayName })}
                      icon="plus"
                      stopped={busy}
                      why={unknown ? say("village.problem.unknown") : undefined}
                      onPress={() => place(prop.id, displayName)}
                    />
                  ) : (
                    <p>{say("village.cannotPlace")}</p>
                  )}
                </li>
              ),
            )}
        </ul>
      )}
      {pages > 1 && (
        <nav
          className="village-actions"
          aria-label={say("village.shelfSearch")}
        >
          <Button
            icon="left"
            word={say("pages.previous")}
            stopped={current === 1}
            onPress={() => turn(current - 1)}
          />
          <p>{say("pages.page", { page: current, all: pages })}</p>
          <Button
            icon="right"
            word={say("pages.next")}
            stopped={current === pages}
            onPress={() => turn(current + 1)}
          />
        </nav>
      )}
    </section>
  );
}
