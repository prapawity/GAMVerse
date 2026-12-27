import type { RefObject } from "react";
import {
  VILLAGE_SHELF_NAME,
  isTenTeamVillage,
  type VillageHistoryEntry,
  type VillagePreview,
  type VillageStatus,
} from "@gammyverse/shared";
import { useShownSettings } from "../../settings/browserSettings";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { VillagePreviewMap } from "./VillagePreviewMap";
import { villageSwitchForPreview, type VillageProblem } from "./villageOffice";
import {
  villageHistoryDate,
  villageIssueHasCapacity,
  villageReviewGroups,
  villageShelfGroups,
} from "./villageReviewModel";

export function VillageMoveReview({
  preview,
  status,
  busy,
  problem,
  writing,
  heading,
  cancel,
  confirm,
}: {
  preview: VillagePreview;
  status: VillageStatus | null;
  busy: boolean;
  problem: VillageProblem | null;
  writing: boolean;
  heading: RefObject<HTMLHeadingElement | null>;
  cancel(): void;
  confirm(): void;
}) {
  const say = useWords(),
    { language } = useShownSettings();
  const expanded = preview.action === "expand",
    historical = preview.action === "history",
    modern = expanded || historical;
  const archive: VillageHistoryEntry | undefined = historical
    ? status?.history?.find((entry) => entry.id === preview.archiveId)
    : undefined;
  const blockers = (preview.issues ?? []).filter(
    (issue) =>
      issue.kind === "booking" ||
      (issue.kind === "desk" && !!issue.ownerUsername),
  );
  const issues = villageReviewGroups(preview),
    shelf = villageShelfGroups(
      preview.shelfItems ?? [],
      language,
      say("village.unknownItem"),
    );
  return (
    <section className="village-preview">
      <h4 ref={heading} tabIndex={-1}>
        {say(
          modern
            ? historical
              ? "village.historyPreviewTitle"
              : "village.reviewTitle"
            : "village.previewTitle",
        )}
      </h4>
      {expanded && <p>{say("village.toTenTeams")}</p>}
      {archive && (
        <p>
          {say(`village.layout.${archive.kind}`)} ·{" "}
          {villageHistoryDate(archive, language)} ·{" "}
          {say("village.historyVersion", { version: archive.transferVersion })}
        </p>
      )}
      {preview.blocked && (
        <div className="village-feedback" role="alert">
          <p>
            {say(
              modern && preview.blocked === "limit"
                ? "village.tenLimit"
                : `village.problem.${preview.blocked}`,
            )}
          </p>
          <ul>
            {(preview.issues ?? [])
              .filter((issue) => !issue.name && villageIssueHasCapacity(issue))
              .map((issue, index) => (
                <li key={`${issue.kind}-${index}`}>
                  {say(`village.issue.${issue.kind}`)} ·{" "}
                  {villageIssueHasCapacity(issue) &&
                    say("village.capacity", {
                      required: issue.required,
                      available: issue.available,
                    })}
                </li>
              ))}
          </ul>
          {blockers.length > 0 && (
            <ul>
              {blockers.map((issue, index) => (
                <li key={`${issue.kind}-${issue.id}-${index}`}>
                  <strong>
                    {issue.name || say(`village.issue.${issue.kind}`)}
                  </strong>
                  {issue.ownerUsername && (
                    <p>
                      {say("village.deskOwner", { name: issue.ownerUsername })}
                    </p>
                  )}
                  <p>{say(`village.reason.${issue.kind}`)}</p>
                  {villageIssueHasCapacity(issue) && (
                    <p>
                      {say("village.capacity", {
                        required: issue.required,
                        available: issue.available,
                      })}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <VillagePreviewMap layout={preview.layout} />
      {expanded && isTenTeamVillage(preview.layout) && (
        <p>{say("village.tenSummary")}</p>
      )}
      <ul className="village-counts">
        <li>{say("village.desks", { count: preview.desks })}</li>
        <li>{say("village.ownedDesks", { count: preview.ownedDesks })}</li>
        {(preview.action === "move" || modern) && (
          <li>{say("village.placed", { count: preview.placed })}</li>
        )}
        <li>{say("village.shelfCount", { count: preview.shelfCount })}</li>
        <li>
          {say(
            preview.blocked ? "village.currentBookings" : "village.bookings",
            { count: preview.bookings },
          )}
        </li>
      </ul>
      {!preview.blocked &&
        (preview.issues ?? []).some(
          (issue) =>
            issue.kind === "team" &&
            villageIssueHasCapacity(issue) &&
            issue.required > issue.available,
        ) && <p role="status">{say("village.redistributed")}</p>}
      {issues.length > 0 && (
        <details
          open={
            !!preview.blocked &&
            blockers.length === 0 &&
            preview.blocked !== "limit"
          }
          className="village-review-items"
        >
          <summary>
            {say("village.itemsReview", { count: preview.issues?.length ?? 0 })}
          </summary>
          {issues.map((group) => (
            <section key={group.kind}>
              <h4>{say(`village.issue.${group.kind}`)}</h4>
              <ul>
                {group.items.map((issue, index) => (
                  <li key={`${issue.id}-${index}`}>
                    <strong>
                      {issue.name || say(`village.issue.${issue.kind}`)}
                    </strong>
                    {issue.ownerUsername && (
                      <p>
                        {say("village.deskOwner", {
                          name: issue.ownerUsername,
                        })}
                      </p>
                    )}
                    <p>{say(`village.reason.${issue.kind}`)}</p>
                    {villageIssueHasCapacity(issue) && (
                      <p>
                        {say("village.capacity", {
                          required: issue.required,
                          available: issue.available,
                        })}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </details>
      )}
      {preview.shelfItems && (
        <details className="village-review-items">
          <summary>
            {say("village.reviewShelf", {
              count: preview.shelfItems.length,
              name: VILLAGE_SHELF_NAME,
            })}
          </summary>
          <p>{say("village.shelfExplanation")}</p>
          {shelf.length ? (
            <ul className="village-shelf-groups">
              {shelf.map((group) => (
                <li key={group.asset}>
                  <strong>
                    {group.name} × {group.ids.length}
                  </strong>
                  <details>
                    <summary>
                      {say("village.itemIds", { count: group.ids.length })}
                    </summary>
                    <ul>
                      {group.ids.map((id) => (
                        <li key={id}>
                          <code>{id}</code>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <p>{say("village.shelfEmpty")}</p>
          )}
        </details>
      )}
      <p>
        {modern
          ? say("village.keepCurrent", { name: VILLAGE_SHELF_NAME })
          : say(
              preview.action === "restore"
                ? "village.keepVillage"
                : "village.keepOriginal",
            )}
      </p>
      {!modern && <p>{say("village.help", { name: VILLAGE_SHELF_NAME })}</p>}
      {modern && <p>{say("village.liveChange")}</p>}
      <div className="village-actions">
        <Button
          word={say(modern ? "village.notMove" : "village.notNow")}
          stopped={writing}
          onPress={cancel}
        />
        <Button
          icon="tick"
          kind="main"
          word={say(`village.${preview.action}`)}
          busy={busy}
          stopped={
            busy ||
            problem === "unknown" ||
            problem === "denied" ||
            preview.language !== language ||
            !villageSwitchForPreview(preview)
          }
          onPress={confirm}
        />
      </div>
    </section>
  );
}
