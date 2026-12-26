import { campusCivicDesign, type OfficeLayoutKind, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";

const LEGACY_ASSETS = ["transport-helicopter", "transport-shuttle", "transport-starfighter", "transport-airplane"] as const;
const POSITION_EPSILON_M = 0.01;

export const mayAlignGeneratedAircraft = (kind: OfficeLayoutKind) => kind === "original";

/** Only relocate unedited aircraft left at positions from the previous generated airfield. */
export function alignGeneratedAircraft(layout: RoomLayout, props: readonly RoomLayoutProp[]) {
  const design = campusCivicDesign(layout);
  if (!design) return [];
  const oldCenter = (design.airfield.x + design.football.x) / 2;
  const oldWidth = design.airfield.width + design.football.width;
  const gap = Math.min(12, (oldWidth - 12) / 2);
  const oldPositions = [
    { x: oldCenter - gap, z: 0 }, { x: oldCenter, z: 0 }, { x: oldCenter + gap, z: 0 },
    { x: oldCenter - gap / 2, z: -4.3 },
  ];
  const candidates = LEGACY_ASSETS.flatMap((asset, index) => {
    const base = props.find(prop => prop.id === `campus-airfield-aircraft-${index + 1}` && prop.asset === asset);
    const old = oldPositions[index]!;
    if (!base || Math.abs(base.x - old.x) > POSITION_EPSILON_M || Math.abs(base.z - old.z) > POSITION_EPSILON_M || Math.abs(base.rotation) > POSITION_EPSILON_M || (base.elevation ?? 0) > POSITION_EPSILON_M) return [];
    return [{ base, prop: { ...base, ...design.pads[index]! } }];
  });
  const moving = new Set(candidates.map(item => item.base.id));
  // Leave occupied stands untouched; the server validates the final placement as well.
  return candidates.filter(({ prop }) => !props.some(other => !moving.has(other.id) && other.id !== prop.id &&
    Math.abs(other.x - prop.x) < (other.width + prop.width) / 2 + 0.5 &&
    Math.abs(other.z - prop.z) < (other.depth + prop.depth) / 2 + 0.5));
}
