import { villageTeamNumber } from "@gammyverse/shared";
import type { ZoneMapRegion } from "./zoneMapModel";

export const OVERVIEW_LETTERS_PX = 18;
const LABEL_HEIGHT_PX = 24, LABEL_PADDING_PX = 8, LABEL_VERTICAL_PADDING_PX = 2;
const LABEL_GAP_PX = 4, MIN_LABEL_GAP_PX = 2;
export type OverviewLabel = { id: string; text: string; x: number; z: number; widthM: number; heightM: number; category: ZoneMapRegion["category"] };
/** Prefer the centre, then a position still inside this house. Use the preferred gap
 * to choose candidates and a smaller clearance for the actual fit. At a fractional
 * SVG scale, recomputing a candidate's exact distance can otherwise lose a number. */
function placeNumber(item: OverviewLabel, depthM: number, placed: readonly OverviewLabel[], pxPerM: number) {
  const others = placed.filter(other => Math.abs(other.x - item.x) < (other.widthM + item.widthM) / 2 + MIN_LABEL_GAP_PX / pxPerM);
  const candidates = [item.z];
  for (const other of others) {
    const distanceM = (other.heightM + item.heightM) / 2 + LABEL_GAP_PX / pxPerM;
    candidates.push(other.z - distanceM, other.z + distanceM);
  }
  return candidates
    .filter(z => Math.abs(z - item.z) <= depthM / 2)
    .sort((a, b) => Math.abs(a - item.z) - Math.abs(b - item.z))
    .find(z => others.every(other => Math.abs(other.z - z) >= (other.heightM + item.heightM) / 2 + MIN_LABEL_GAP_PX / pxPerM));
}

function labelPriority(region: ZoneMapRegion): number {
  if (region.teamNumber === undefined) return 2;
  return region.category === "team" ? 0 : 1;
}

/** House numbers take priority. Show meeting numbers as one complete set when they fit. */
export function overviewLabels(regions: readonly ZoneMapRegion[], pxPerM: number, fontPx = OVERVIEW_LETTERS_PX, meetingNumbers = true): OverviewLabel[] {
  if (!(pxPerM > 0)) return [];
  const placed: OverviewLabel[] = [];
  const ordered = [...regions].sort((a, b) => labelPriority(a) - labelPriority(b));
  for (const region of ordered) {
    const number = region.teamNumber;
    if (!meetingNumbers && region.category === "meeting") continue;
    const text = number ? villageTeamNumber(number) : region.id.startsWith("square-") || region.id.startsWith("cafe-") ? region.label : "";
    if (!text) continue;
    const widthM = (text.length * fontPx * 0.65 + LABEL_PADDING_PX) / pxPerM, heightM = Math.max(LABEL_HEIGHT_PX, fontPx + LABEL_VERTICAL_PADDING_PX) / pxPerM;
    const item = { id: region.id, category: region.category, text, x: region.x, z: region.z, widthM, heightM };
    if (!number && widthM > region.width) continue;
    const z = placeNumber(item, region.depth, placed, pxPerM);
    if (z === undefined) continue;
    item.z = z;
    placed.push(item);
  }
  const meetings = regions.filter(region => region.category === "meeting" && region.teamNumber !== undefined);
  const complete = placed.filter(label => label.category === "meeting").length === meetings.length;
  // Retry once without the meeting numbers so the shared landmarks can use their space.
  return meetingNumbers && !complete ? overviewLabels(regions, pxPerM, fontPx, false) : placed;
}
