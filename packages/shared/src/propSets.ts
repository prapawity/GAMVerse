// Ready-made prop sets for the editor (phase 4 of "2D layering and prop placement", PROJECT_DOCS.md). Offsets are in
// metres from the set's anchor, on the 1 m grid; seats face -z at rotation 0 (their backrest at +z), so a chair north
// of a table turns half round. `onSurface` items stand on the prop below them.
const HALF_TURN = Math.PI, QUARTER = Math.PI / 2;

export type PropSetItem = { asset: string; dx: number; dz: number; rotation?: number; onSurface?: boolean };
export type PropSet = { id: string; label: string; items: readonly PropSetItem[] };

const row = (asset: string, xs: readonly number[], dz: number, rotation = 0): PropSetItem[] => xs.map((dx) => ({ asset, dx, dz, rotation }));

export const PROP_SETS: readonly PropSet[] = [
  { id: "meeting-6", label: "Meeting table, 6 chairs", items: [
    { asset: "vx-meeting-table-eight-oak", dx: 0, dz: 0 },
    ...row("vx-chair-compact-fabric-navy", [-1, 0, 1], -1.5, HALF_TURN), ...row("vx-chair-compact-fabric-navy", [-1, 0, 1], 1.5),
  ] },
  { id: "desk", label: "Desk, chair, monitor", items: [
    { asset: "vx-desk-writing-oak", dx: 0, dz: 0 }, { asset: "vx-office-chair-task-navy", dx: 0, dz: 1 },
    { asset: "vx-gadget-laptop-graphite", dx: -0.3, dz: 0, onSurface: true }, { asset: "vx-decor-plant-mini-teal", dx: 0.35, dz: 0, onSurface: true },
  ] },
  { id: "lounge", label: "Lounge corner", items: [
    { asset: "vx-coffee-table-rect-oak", dx: 0, dz: 0 }, { asset: "vx-sofa-two-teal", dx: 0, dz: 1 },
    { asset: "vx-armchair-club-teal", dx: -1.5, dz: 0, rotation: -QUARTER }, { asset: "vx-armchair-club-teal", dx: 1.5, dz: 0, rotation: QUARTER },
    { asset: "vx-potted-ficus-terracotta", dx: -1.5, dz: 1 }, { asset: "vx-lamp-floor-oak", dx: 1.5, dz: 1 },
  ] },
  { id: "seating-rows", label: "Seating, 4 rows of 6 (facing north)", items: [0, 1, 2, 3].flatMap((r) => row("vx-chair-compact-fabric-plum", [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5], r)) },
];

/** A set's items turned by `quarter` quarter turns about its anchor, the same way prop rotation turns (x' = x cos + z sin). */
export function rotatedPropSetItems(set: PropSet, quarter: number): PropSetItem[] {
  const q = ((quarter % 4) + 4) % 4;
  const cos = [1, 0, -1, 0][q]!, sin = [0, 1, 0, -1][q]!;
  return set.items.map((item) => ({ ...item, dx: item.dx * cos + item.dz * sin + 0, dz: -item.dx * sin + item.dz * cos + 0, rotation: (item.rotation ?? 0) + q * HALF_TURN / 2 }));
}
