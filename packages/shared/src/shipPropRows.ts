import type { RoomPropEditorRole } from "./roomPropTypes.js";
import type { ShipProp, ShipPropKind } from "./shipProps.js";

// Shared helpers for the ship prop lists (shipProps.ts and its rounds): palette, the row format and the grouping helper.
export const WHITE = "#eef1f4", STEEL = "#8d97a3", DARK = "#3a414c", CYAN = "#6fe3ff", WOOD = "#d9b98a", TEAL = "#4fb3a8", ORANGE = "#f0902f";
export const GREEN = "#5f9e58", BLUE = "#4a7fd0", RED = "#e05a47", GLASS = "#8cc9f0", PURPLE = "#8a6bd1", AMBER = "#f4c95d", PINK = "#e97399";

export type Row = [slug: string, label: string, kind: ShipPropKind, w: number, d: number, h: number, collision: boolean, colors: readonly [string, string, string], prompt: string, legacyDirectional?: boolean];
/** Only props whose facing reads clearly in 2D get four Codex-drawn facings; the rest use one sprite (cost: ~20k tokens per facing set). */
const DIRECTIONAL_KINDS: ReadonlySet<ShipPropKind> = new Set(["chair", "armchair", "sofa", "bench", "bed", "desk", "bleacher", "hover-bike"]);

export const group = (name: string, editorRole: RoomPropEditorRole | undefined, rows: Row[]): ShipProp[] => rows.map(([slug, label, kind, widthM, depthM, heightM, collision, colors, prompt]) => ({
  asset: `ship-${slug}`, label, group: `Ship · ${name}`, kind, widthM, depthM, heightM, collision, colors, prompt,
  ...(DIRECTIONAL_KINDS.has(kind) ? { directional: true } : {}), ...(editorRole ? { editorRole } : {}),
}));
