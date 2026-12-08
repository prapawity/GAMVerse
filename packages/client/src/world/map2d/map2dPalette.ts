// The 2D map's single palette (Gather-style CI): a ship interior at night. Value layers run corridor (mid) → walls
// (darkest) → floors (mid-dark) → props and people (brightest), with cyan and amber reserved for lights and screens.
// Every 2D surface takes its colour from here, so the map reads as one hand-picked set.
export const NIGHT = {
  void: "#070b1a",
  corridor: "#2f3742",
  wallFace: "#262b3b",
  wallFaceLight: "#343b52",
  wallSeam: "#191d29",
  wallTop: "#1b1f2c",
  post: "#4a5470",
  glass: "#1d2c4a",
  glassStar: "#9fb8e8",
  cyan: "#6fe3ff",
  amber: "#f4c95d",
  shade: "28, 20, 48",
} as const;

/** Room floors: four deep tones, one per room picked from its id so neighbours differ but a room stays the same. */
export const NIGHT_FLOORS = ["#b3c4d2", "#cfbfce", "#bdd2c3", "#dbc7b0"] as const;
/** Shared rooms by kind. */
const NIGHT_ROOM_FLOORS: Record<string, string> = { meeting: "#c6c1db", restroom: "#b9d3d7" };

function hashId(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function nightFloorColor(zone: { id: string; kind: string }) {
  return zone.kind === "private" ? NIGHT_FLOORS[hashId(zone.id) % NIGHT_FLOORS.length]! : NIGHT_ROOM_FLOORS[zone.kind] ?? NIGHT_FLOORS[0];
}
