import { useLayoutEffect, useRef, useState } from "react";
import type { VillageHistoryEntry } from "@gammyverse/shared";
import { useShownSettings } from "../../settings/browserSettings";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import {
  villageHistoryDate,
  VILLAGE_HISTORY_PAGE_ITEMS,
} from "./villageReviewModel";

/** Complete pre-move snapshots are distinct from ordinary map and furniture revisions. Selection only requests a preview. */
export function VillageHistory({
  entries,
  busy,
  preview,
}: {
  entries: readonly VillageHistoryEntry[];
  busy: boolean;
  preview(id: string): void;
}) {
  const say = useWords(),
    { language } = useShownSettings(),
    [page, setPage] = useState(1),
    heading = useRef<HTMLParagraphElement>(null),
    focus = useRef(false);
  const pages = Math.max(
      1,
      Math.ceil(entries.length / VILLAGE_HISTORY_PAGE_ITEMS),
    ),
    current = Math.min(page, pages);
  useLayoutEffect(() => {
    if (focus.current) {
      heading.current?.focus({ preventScroll: true });
      focus.current = false;
    }
  }, [current]);
  const turn = (next: number) => {
    focus.current = true;
    setPage(next);
  };
  return (
    <section className="village-history">
      {entries[0] && (
        <Button
          wide
          icon="undo"
          word={say("village.rollback")}
          stopped={busy}
          onPress={() => preview(entries[0].id)}
        />
      )}
      <details>
        <summary>
          {say("village.historyTitle", { count: entries.length })}
        </summary>
        <p>{say("village.historyHelp")}</p>
        {!entries.length ? (
          <p>{say("village.historyEmpty")}</p>
        ) : (
          <>
            <p ref={heading} tabIndex={-1} role="status" aria-live="polite">
              {say("pages.page", { page: current, all: pages })}
            </p>
            <ul className="calm-list">
              {entries
                .slice(
                  (current - 1) * VILLAGE_HISTORY_PAGE_ITEMS,
                  current * VILLAGE_HISTORY_PAGE_ITEMS,
                )
                .map((entry) => (
                  <li key={entry.id}>
                    <strong>
                      {say(`village.layout.${entry.kind}`)} ·{" "}
                      {say("village.historyVersion", {
                        version: entry.transferVersion,
                      })}
                    </strong>
                    <span>{villageHistoryDate(entry, language)}</span>
                    <span>{say("village.historyAvailable")}</span>
                    <Button
                      icon="map"
                      word={say("village.historyPreview")}
                      label={`${say("village.historyPreview")} ${say(`village.layout.${entry.kind}`)} ${villageHistoryDate(entry, language)} ${say("village.historyVersion", { version: entry.transferVersion })}`}
                      stopped={busy}
                      onPress={() => preview(entry.id)}
                    />
                  </li>
                ))}
            </ul>
            {pages > 1 && (
              <nav
                className="village-actions"
                aria-label={say("village.historyPages")}
              >
                <Button
                  icon="left"
                  word={say("pages.previous")}
                  stopped={current === 1 || busy}
                  onPress={() => turn(current - 1)}
                />
                <span>{say("pages.page", { page: current, all: pages })}</span>
                <Button
                  icon="right"
                  word={say("pages.next")}
                  stopped={current === pages || busy}
                  onPress={() => turn(current + 1)}
                />
              </nav>
            )}
          </>
        )}
      </details>
    </section>
  );
}
