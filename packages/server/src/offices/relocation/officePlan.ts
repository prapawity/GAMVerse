import { createHash } from "node:crypto";
import {
  activityFeature,
  addTemplateSports,
  type ActivityFeature,
  isTenTeamVillage,
  moveOfficeToVillage,
  teamHouses,
  type VillageAction,
  type VillageLanguage,
  type VillagePreview,
  type VillagePreviewIssue,
  type VillageStatus,
  type VillageSwitch,
  type VillageTarget,
} from "@gammyverse/shared";
import { VillageProblem, type VillageDestination, type VillageSnapshot } from "../village/types.js";
import { tenTeamLayout } from "./tenTeamLayout.js";
import { reviewDestination } from "./reviewDestination.js";
import { furnishVillage } from "./villageFurniture.js";

type Plan = VillageDestination & { action: VillageAction; placed: number };
type Selection = { plan: Plan; issues?: VillagePreviewIssue[]; limit?: boolean };
type SportsFlags = Partial<Record<ActivityFeature, boolean>>;
type SportsFilter = (asset: string) => boolean;

export function villageStatus(source: VillageSnapshot): VillageStatus {
  const state = source.state === "original" && teamHouses(source.layout).length ? "native" : source.state;
  return {
    state,
    versions: source.versions,
    shelfCount: source.shelf.length,
    ...(source.tenTeams || isTenTeamVillage(source.layout) ? { tenTeams: true } : {}),
    ...(source.history?.length ? { history: source.history } : {}),
  };
}

function buildVillage(source: VillageSnapshot, language: VillageLanguage, enabled: SportsFilter): Plan {
  let moved;
  try {
    moved = moveOfficeToVillage(source.layout, {
      people: source.versions.people,
      language,
      bookedRoomIds: new Set(source.bookedRoomIds),
    });
  } catch (error) {
    if (error instanceof RangeError) throw new VillageProblem("limit", "This village would exceed the map limits.");
    throw error;
  }
  if (moved.issues.length) throw new VillageProblem("invalid", "The generated village is not usable.");
  return { ...furnishVillage(source, addTemplateSports(moved.layout, enabled)), action: "move" };
}

function selectPlan(source: VillageSnapshot, language: VillageLanguage, target?: VillageTarget, flags?: SportsFlags): Selection {
  const enabled = (asset: string) => {
    const feature = activityFeature(asset);
    return !!feature && (!flags || flags[feature] === true);
  };
  const { state, tenTeams } = villageStatus(source);
  if (target?.action === "expand") {
    if (tenTeams) throw new VillageProblem("native", "This office already has a ten-team village.");
    const { layout, issues, limit } = tenTeamLayout(source, language);
    return { plan: { ...furnishVillage(source, addTemplateSports(layout, enabled)), action: "expand" }, issues, limit };
  }
  if (!target) {
    if (state === "native") throw new VillageProblem("native", "This office already uses a village.");
    if (state === "original") return { plan: buildVillage(source, language, enabled) };
  }
  const archived = source.opposite;
  if (!archived || (target ? archived.id !== target.archiveId : archived.kind !== (state === "village" ? "original" : "village")))
    throw new VillageProblem("stale", "The saved map is not available.");
  const { rawConfig, rawProps, layout, shelf } = archived;
  const action = target ? "history" : state === "village" ? "restore" : "return";
  // A history preview shows the furniture that will actually be on the selected floor.
  return { plan: { action, layout, rawConfig, rawProps, shelf, placed: target ? layout.props.length : 0 } };
}

/** Bind the choice and computed result to the preview. This comparison supplements owner and version checks under lock. */
function prepare(source: VillageSnapshot, language: VillageLanguage, target?: VillageTarget, flags?: SportsFlags) {
  const choice = selectPlan(source, language, target, flags);
  const review = reviewDestination(source, choice.plan.layout, choice.issues, choice.limit);
  const plan = { ...choice.plan, layout: review.layout };
  const { action, placed, layout, shelf } = plan;
  const desks = layout.zones.filter((zone) => zone.kind === "private");
  const preview: VillagePreview = {
    action,
    language,
    versions: source.versions,
    layout,
    placed,
    shelfCount: shelf.length,
    desks: desks.length,
    ownedDesks: desks.filter((desk) => desk.ownerUsername).length,
    bookings: source.bookedCount,
  };
  if (target) {
    if (target.action === "history") preview.archiveId = target.archiveId;
    preview.issues = review.issues;
    preview.shelfItems = shelf.map(({ id, asset }) => ({ id, asset }));
    if (review.blocked) preview.blocked = review.blocked;
    else {
      const capacity = source.bookedRoomIds.map((id) => [id, source.requiredSeats[id]]);
      preview.previewKey = createHash("sha256")
        .update(JSON.stringify([source.officeId, source.actor, capacity, preview]))
        .digest("hex");
    }
  } else if (review.blocked) {
    throw new VillageProblem(review.blocked, "The other layout cannot retain every desk owner and booking.");
  }
  return { plan, preview };
}

export function previewOfficeSwitch(source: VillageSnapshot, language: VillageLanguage, target?: VillageTarget, flags?: SportsFlags): VillagePreview {
  return prepare(source, language, target, flags).preview;
}

export function planOfficeSwitch(source: VillageSnapshot, language: VillageLanguage, request?: VillageSwitch, flags?: SportsFlags): Plan {
  const target =
    request?.action === "expand"
      ? { action: "expand" as const }
      : request?.action === "history"
        ? { action: "history" as const, archiveId: request.archiveId! }
        : undefined;
  const { plan, preview } = prepare(source, language, target, flags);
  if (preview.blocked) throw new VillageProblem(preview.blocked, "Resolve the listed problems before changing the layout.");
  if (request && (request.action !== plan.action || request.previewKey !== preview.previewKey))
    throw new VillageProblem("stale", "The selected layout has changed. Preview it again.");
  return plan;
}
