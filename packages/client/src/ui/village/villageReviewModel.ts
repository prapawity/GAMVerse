import {
  roomPropDefinition,
  type VillageHistoryEntry,
  type VillagePreview,
  type VillagePreviewIssue,
} from "@gammyverse/shared";
import { thingName } from "../office/thingNames";
import type { Language } from "../../settings/personSettings";

export const VILLAGE_HISTORY_PAGE_ITEMS = 6;
const REVIEW_KINDS = ["people", "team", "desk", "room", "booking"] as const;
/** Counts never invent missing mappings. Every issue and shelf ID comes from the server. */
export function villageReviewGroups(preview: VillagePreview) {
  return REVIEW_KINDS.flatMap((kind) => {
    const items = (preview.issues ?? []).filter((issue) => issue.kind === kind);
    return items.length ? [{ kind, items }] : [];
  });
}
export function villageShelfGroups(
  items: NonNullable<VillagePreview["shelfItems"]>,
  language: Language,
  unknown: string,
) {
  const groups = new Map<
    string,
    { asset: string; name: string; ids: string[] }
  >();
  for (const item of items) {
    const definition = roomPropDefinition(item.asset),
      group = groups.get(item.asset);
    if (group) group.ids.push(item.id);
    else
      groups.set(item.asset, {
        asset: item.asset,
        name: definition ? thingName(definition, language) : unknown,
        ids: [item.id],
      });
  }
  return [...groups.values()];
}
export function villageHistoryDate(
  entry: VillageHistoryEntry,
  language: Language,
): string {
  const date = new Date(entry.createdAt);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(language === "th" ? "th-TH-u-nu-latn" : "en-GB", {
        dateStyle: "medium",
        timeStyle: "medium",
      }).format(date)
    : "—";
}
export const villageIssueHasCapacity = (
  issue: VillagePreviewIssue,
): issue is VillagePreviewIssue & { required: number; available: number } =>
  typeof issue.required === "number" && typeof issue.available === "number";
