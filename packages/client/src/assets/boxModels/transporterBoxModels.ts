import { creatureMountBoxes } from "./creatureMountBoxModels";
import { TRANSPORTERS, LEGACY_TRANSPORTERS, VEHICLE_MODEL_LENGTH_M, VOXEL_ANIM, isCreatureMount } from "@gammyverse/shared";
import { poweredTransporterParts } from "./expandedTransporterModels";
import type { Box } from "./boxModelTypes";
import { AERIAL_TRANSPORTER_BUILDERS } from "./aerialTransporterBoxModels";

// One box model per transporter, authored at the drive size: VEHICLE_MODEL_LENGTH_M long along z, front at +z,
// width from TRANSPORTERS. Everything hovers on dark pads over a glowing cyan skirt, the GAMVerse ship look.
const L = VEHICLE_MODEL_LENGTH_M, HALF = L / 2;
const PAD = "#3a414c", CYAN = "#6fe3ff", GLASS = "#5aa8e0", TAIL = "#ff6b6b", DARK = "#2b2f36", WHITE = "#f2f2f0";
const GLOW = VOXEL_ANIM.glow, BLINK = VOXEL_ANIM.blink;

/** Four hover pads and the glowing skirt every wheeled-style transporter floats on. */
function hover(w: number, padH = 0.1, rise = 0.12): Box[] {
  const x = w / 2 - 0.13, z = HALF - 0.38;
  return [
    [-x, 0.02, z, 0.22, padH, 0.4, PAD], [x, 0.02, z, 0.22, padH, 0.4, PAD], [-x, 0.02, -z, 0.22, padH, 0.4, PAD], [x, 0.02, -z, 0.22, padH, 0.4, PAD],
    [0, rise, 0, w + 0.02, 0.03, L - 0.1, CYAN, GLOW],
  ];
}
/** Head and tail lights on the front (+z) and back faces at height y. */
function lights(w: number, y: number, front = HALF, back = -HALF): Box[] {
  const x = w / 2 - 0.16;
  return [[-x, y, front, 0.16, 0.06, 0.02, CYAN], [x, y, front, 0.16, 0.06, 0.02, CYAN], [-x, y, back, 0.16, 0.05, 0.02, TAIL], [x, y, back, 0.16, 0.05, 0.02, TAIL]];
}

type CarStyle = { w: number; body: string; roof?: string; bodyH?: number; cabinH?: number; cabinZ?: number; cabinL?: number; low?: boolean };
/** A hover car: body, glass cabin and a roof cap, plus lights. */
function car({ w, body, roof = body, bodyH = 0.3, cabinH = 0.26, cabinZ = -0.1, cabinL = 1.0, low = false }: CarStyle): Box[] {
  const y0 = low ? 0.1 : 0.15;
  const top = y0 + bodyH;
  return [
    ...hover(w, low ? 0.07 : 0.1, y0 - 0.03),
    [0, y0, 0, w, bodyH, L - 0.1, body],
    [0, top, cabinZ, w * 0.82, cabinH, cabinL, GLASS],
    [0, top + cabinH, cabinZ, w * 0.8, 0.04, cabinL * 0.92, roof],
    ...lights(w, y0 + bodyH * 0.5, HALF - 0.05, -HALF + 0.05),
  ];
}
/** A cab-over truck: short cab at the front, a cargo part behind. */
function truck(w: number, cab: string, cargo: Box[]): Box[] {
  return [
    ...hover(w),
    [0, 0.15, HALF - 0.38, w, 0.62, 0.66, cab], [0, 0.5, HALF - 0.04, w * 0.84, 0.22, 0.02, GLASS],
    [0, 0.15, -0.35, w, 0.08, 1.4, DARK],
    ...cargo,
    ...lights(w, 0.3, HALF - 0.05, -HALF + 0.05),
  ];
}

const BUILDERS: Record<string, (w: number) => Box[]> = {
  ...AERIAL_TRANSPORTER_BUILDERS,
  "car-sedan": (w) => car({ w, body: WHITE }),
  "car-hatchback-sports": (w) => [...car({ w, body: "#e04f5f", cabinZ: -0.2, cabinL: 0.9, cabinH: 0.22 }), [0, 0.45, -HALF + 0.12, w * 0.9, 0.04, 0.2, DARK]],
  "car-taxi": (w) => [...car({ w, body: "#f2c14e" }), [0, 0.75, -0.1, 0.36, 0.1, 0.16, WHITE, BLINK], [0, 0.3, 0, w + 0.01, 0.06, L - 0.3, DARK]],
  "car-kart-oopi": (w) => [...hover(w, 0.07, 0.08), [0, 0.1, 0, w * 0.9, 0.14, L - 0.3, "#4aa36c"], [0, 0.24, -0.25, 0.42, 0.3, 0.3, DARK], [0, 0.24, 0.35, 0.3, 0.12, 0.2, "#4aa36c"],
    [0, 0.36, 0.25, 0.4, 0.04, 0.04, DARK], [0, 0.24, -HALF + 0.12, w, 0.05, 0.2, DARK], ...lights(w, 0.15)],
  "vehicle-speedster": (w) => [...car({ w, body: "#3f74c9", low: true, bodyH: 0.2, cabinH: 0.18, cabinL: 0.8, cabinZ: -0.25 }),
    [0, 0.3, HALF - 0.35, w * 0.7, 0.04, 0.5, CYAN, GLOW], [-w / 2 + 0.05, 0.3, -HALF + 0.2, 0.06, 0.22, 0.3, "#3f74c9"], [w / 2 - 0.05, 0.3, -HALF + 0.2, 0.06, 0.22, 0.3, "#3f74c9"]],
  "vehicle-racer": (w) => [...car({ w, body: "#e8742a", low: true, bodyH: 0.22, cabinH: 0.2, cabinL: 0.7, cabinZ: -0.15 }),
    [0, 0.32, 0, 0.16, 0.01, L - 0.2, WHITE], [0, 0.48, -HALF + 0.14, w, 0.04, 0.22, DARK], [-w / 3, 0.32, -HALF + 0.14, 0.05, 0.16, 0.05, DARK], [w / 3, 0.32, -HALF + 0.14, 0.05, 0.16, 0.05, DARK]],
  "vehicle-suv": (w) => car({ w, body: "#4aa36c", bodyH: 0.4, cabinH: 0.3, cabinL: 1.5, cabinZ: -0.2 }),
  "vehicle-monster-truck": (w) => {
    const pads: Box[] = [[-w / 2 + 0.16, 0, HALF - 0.42, 0.32, 0.34, 0.6, PAD], [w / 2 - 0.16, 0, HALF - 0.42, 0.32, 0.34, 0.6, PAD], [-w / 2 + 0.16, 0, -HALF + 0.42, 0.32, 0.34, 0.6, PAD], [w / 2 - 0.16, 0, -HALF + 0.42, 0.32, 0.34, 0.6, PAD]];
    return [...pads, [0, 0.34, 0, w, 0.04, L - 0.2, CYAN, GLOW], [0, 0.38, 0, w * 0.9, 0.36, L - 0.2, "#c25bd6"], [0, 0.74, -0.15, w * 0.72, 0.3, 1.0, GLASS], [0, 1.04, -0.15, w * 0.7, 0.05, 0.92, "#c25bd6"], ...lights(w * 0.9, 0.55)];
  },
  "vehicle-truck": (w) => truck(w, "#e8742a", [[0, 0.23, -0.35, w * 1.02, 0.85, 1.4, WHITE], [-w / 2 - 0.01, 0.4, -0.35, 0.01, 0.5, 1.3, "#e8742a"], [w / 2 + 0.01, 0.4, -0.35, 0.01, 0.5, 1.3, "#e8742a"]]),
  "kenney-editor-car-kit-ambulance": (w) => truck(w, WHITE, [[0, 0.23, -0.35, w, 0.8, 1.4, WHITE], [-w / 2 - 0.01, 0.55, -0.35, 0.01, 0.16, 0.5, "#e04f5f"], [w / 2 + 0.01, 0.55, -0.35, 0.01, 0.16, 0.5, "#e04f5f"],
    [-w / 2 - 0.01, 0.48, -0.35, 0.01, 0.3, 0.16, "#e04f5f"], [w / 2 + 0.01, 0.48, -0.35, 0.01, 0.3, 0.16, "#e04f5f"], [-0.2, 0.78, HALF - 0.38, 0.14, 0.06, 0.12, "#e04f5f", BLINK], [0.2, 0.78, HALF - 0.38, 0.14, 0.06, 0.12, GLASS, BLINK]]),
  "kenney-editor-car-kit-delivery-flat": (w) => truck(w, "#3f74c9", [[0, 0.23, -0.35, w, 0.06, 1.4, "#8a5a2b"], [-0.2, 0.29, -0.5, 0.4, 0.3, 0.4, "#c98d60"], [0.25, 0.29, -0.1, 0.35, 0.25, 0.35, "#c98d60"]]),
  "kenney-editor-car-kit-delivery": (w) => truck(w, "#f2c14e", [[0, 0.23, -0.35, w, 0.8, 1.4, "#f2c14e"], [0, 0.4, -0.35, w + 0.02, 0.2, 0.9, DARK]]),
  "kenney-editor-car-kit-firetruck": (w) => truck(w, "#e04f5f", [[0, 0.23, -0.35, w, 0.5, 1.4, "#e04f5f"], [0, 0.73, -0.3, 0.3, 0.06, 1.5, "#c9d1d9"], [0, 0.79, -0.3, 0.3, 0.02, 0.06, "#c9d1d9"],
    [-w / 2 - 0.01, 0.35, -0.35, 0.01, 0.06, 1.3, WHITE], [w / 2 + 0.01, 0.35, -0.35, 0.01, 0.06, 1.3, WHITE], [0, 0.77, HALF - 0.38, 0.4, 0.06, 0.12, "#e04f5f", BLINK]]),
  "kenney-editor-car-kit-garbage-truck": (w) => truck(w, "#4aa36c", [[0, 0.23, -0.35, w, 0.85, 1.4, "#2f6b3a"], [0, 0.9, -0.35, w * 0.9, 0.06, 1.3, "#4aa36c"], [-w / 2 - 0.01, 0.5, -0.35, 0.01, 0.22, 0.22, WHITE], [w / 2 + 0.01, 0.5, -0.35, 0.01, 0.22, 0.22, WHITE]]),
  "kenney-editor-car-kit-police": (w) => [...car({ w, body: WHITE, roof: DARK }), [0, 0.32, 0, w + 0.01, 0.12, L - 0.6, "#2b3a55"], [-0.15, 0.75, -0.1, 0.24, 0.07, 0.14, "#3f74c9", BLINK], [0.15, 0.75, -0.1, 0.24, 0.07, 0.14, "#e04f5f", BLINK]],
  "kenney-editor-car-kit-race-future": (w) => [...hover(w, 0.06, 0.08), [0, 0.1, 0.1, w, 0.16, L - 0.3, "#1d1d24"], [0, 0.26, -0.2, w * 0.5, 0.16, 0.9, GLASS], [0, 0.1, HALF - 0.08, w * 0.6, 0.1, 0.1, CYAN, GLOW],
    [-w / 2, 0.14, 0, 0.02, 0.04, L - 0.4, CYAN, GLOW], [w / 2, 0.14, 0, 0.02, 0.04, L - 0.4, CYAN, GLOW], [0, 0.3, -HALF + 0.12, w * 1.05, 0.04, 0.22, "#c25bd6"]],
  "kenney-editor-car-kit-race": (w) => [...car({ w, body: "#e04f5f", low: true, bodyH: 0.22, cabinH: 0.18, cabinL: 0.6, cabinZ: -0.1 }), [0, 0.32, 0, 0.3, 0.01, L - 0.2, WHITE], [0, 0.5, -HALF + 0.12, w, 0.05, 0.2, "#e04f5f"],
    [-0.2, 0.33, 0.4, 0.14, 0.01, 0.14, WHITE], [0.2, 0.33, 0.4, 0.14, 0.01, 0.14, WHITE]],
  "kenney-editor-car-kit-sedan-sports": (w) => car({ w, body: "#2bb3b1", roof: DARK, bodyH: 0.26, cabinH: 0.22, cabinL: 0.95 }),
  "kenney-editor-car-kit-suv-luxury": (w) => [...car({ w, body: "#1d1d24", bodyH: 0.4, cabinH: 0.3, cabinL: 1.5, cabinZ: -0.2 }), [0, 0.4, HALF - 0.04, w * 0.6, 0.08, 0.02, "#c9d1d9"]],
  "kenney-editor-car-kit-suv": (w) => [...car({ w, body: "#3f74c9", bodyH: 0.4, cabinH: 0.3, cabinL: 1.5, cabinZ: -0.2 }), [0, 0.9, -0.2, w * 0.7, 0.06, 1.2, DARK]],
  "kenney-editor-car-kit-tractor-police": (w) => tractor(w, "#2b3a55", true),
  "kenney-editor-car-kit-tractor-shovel": (w) => [...tractor(w, "#f2c14e", false), [0, 0.05, HALF + 0.05, w * 1.05, 0.3, 0.2, "#9aa3ad"], [-w / 2 + 0.1, 0.3, HALF - 0.2, 0.06, 0.06, 0.5, DARK], [w / 2 - 0.1, 0.3, HALF - 0.2, 0.06, 0.06, 0.5, DARK]],
  "kenney-editor-car-kit-tractor": (w) => tractor(w, "#4aa36c", false),
  "kenney-editor-car-kit-truck-flat": (w) => truck(w, "#9aa3ad", [[0, 0.23, -0.35, w, 0.06, 1.4, "#55606e"], [-w / 2 + 0.03, 0.29, -0.35, 0.04, 0.2, 1.4, "#55606e"], [w / 2 - 0.03, 0.29, -0.35, 0.04, 0.2, 1.4, "#55606e"]]),
  "kenney-editor-car-kit-truck": (w) => truck(w, "#3f74c9", [[0, 0.23, -0.35, w * 1.02, 0.85, 1.4, "#c9d1d9"]]),
  "kenney-editor-car-kit-van": (w) => [...hover(w), [0, 0.15, 0, w, 0.8, L - 0.1, "#f2c14e"], [0, 0.55, HALF - 0.04, w * 0.84, 0.28, 0.02, GLASS], [0, 0.95, -0.1, w * 0.9, 0.04, 1.6, WHITE],
    [-w / 2 - 0.01, 0.55, -0.2, 0.01, 0.22, 0.8, GLASS], [w / 2 + 0.01, 0.55, -0.2, 0.01, 0.22, 0.8, GLASS], [0, 0.25, 0, w + 0.01, 0.08, L - 0.2, WHITE], ...lights(w, 0.32)],
  "transport-hover-bike": (w) => [[0, 0.1, HALF - 0.4, 0.26, 0.12, 0.5, PAD], [0, 0.1, -HALF + 0.4, 0.26, 0.12, 0.5, PAD], [0, 0.22, 0, 0.3, 0.03, L - 0.5, CYAN, GLOW],
    [0, 0.25, 0, w * 0.6, 0.2, 1.4, "#c25bd6"], [0, 0.45, -0.25, 0.28, 0.08, 0.5, DARK], [0, 0.45, 0.45, 0.2, 0.2, 0.2, "#c25bd6"], [0, 0.65, 0.5, w, 0.04, 0.05, DARK], [0, 0.3, HALF - 0.32, 0.12, 0.08, 0.02, CYAN]],
  "transport-mini-bus": (w) => [...hover(w), [0, 0.15, 0, w, 0.9, L - 0.1, "#f2c14e"], [0, 0.55, HALF - 0.04, w * 0.86, 0.36, 0.02, GLASS],
    [-w / 2 - 0.01, 0.6, -0.1, 0.01, 0.28, 1.6, GLASS], [w / 2 + 0.01, 0.6, -0.1, 0.01, 0.28, 1.6, GLASS], [0, 1.05, 0, w * 0.94, 0.06, L - 0.3, WHITE], [0, 0.35, 0, w + 0.01, 0.06, L - 0.2, DARK], ...lights(w, 0.3)],
  "transport-saucer": (w) => {
    const ring = (r: number, y: number, h: number, c: string, anim?: number): Box[] => [[0, y, 0, r * 2, h, r * 1.2, c, anim], [0, y, 0, r * 1.2, h, r * 2, c, anim], [0, y, 0, r * 1.7, h, r * 1.7, c, anim]];
    return [[0, 0.02, 0, 0.3, 0.12, 0.3, PAD], ...ring(w / 2, 0.14, 0.04, CYAN, GLOW), ...ring(w / 2 - 0.02, 0.18, 0.16, "#c9d1d9"), ...ring(w / 2 - 0.25, 0.34, 0.1, "#9aa3ad"), ...ring(0.32, 0.44, 0.28, GLASS),
      [-0.5, 0.24, 0.5, 0.08, 0.06, 0.02, CYAN, BLINK], [0.5, 0.24, 0.5, 0.08, 0.06, 0.02, CYAN, BLINK]];
  },
  "transport-scooter": (w) => [[0, 0.02, HALF - 0.35, 0.18, 0.12, 0.3, PAD], [0, 0.02, -HALF + 0.35, 0.18, 0.12, 0.3, PAD], [0, 0.14, 0, w * 0.7, 0.06, 1.5, "#2bb3b1"],
    [0, 0.2, HALF - 0.38, 0.08, 0.6, 0.08, DARK], [0, 0.8, HALF - 0.38, w, 0.05, 0.06, DARK], [0, 0.2, -0.4, 0.28, 0.12, 0.5, "#2bb3b1"], [0, 0.62, HALF - 0.33, 0.1, 0.06, 0.02, CYAN]],
};

/** A farm-style hover tractor: big back pads, small front pads and an open roll cage over the seat. */
function tractor(w: number, body: string, patrol: boolean): Box[] {
  const back: Box[] = [[-w / 2 + 0.15, 0, -HALF + 0.45, 0.3, 0.42, 0.6, PAD], [w / 2 - 0.15, 0, -HALF + 0.45, 0.3, 0.42, 0.6, PAD]];
  const front: Box[] = [[-w / 2 + 0.15, 0, HALF - 0.35, 0.24, 0.22, 0.4, PAD], [w / 2 - 0.15, 0, HALF - 0.35, 0.24, 0.22, 0.4, PAD]];
  const boxes: Box[] = [...back, ...front, [0, 0.2, 0, w * 0.5, 0.03, L - 0.3, CYAN, GLOW], [0, 0.22, 0.3, w * 0.5, 0.35, 1.0, body], [0, 0.22, -0.45, w * 0.7, 0.3, 0.6, body], [0, 0.52, -0.45, 0.36, 0.14, 0.3, DARK]];
  for (const x of [-1, 1]) for (const z of [-0.75, -0.15]) boxes.push([x * w * 0.33, 0.52, z, 0.04, 0.5, 0.04, DARK]);
  boxes.push([0, 1.02, -0.45, w * 0.72, 0.04, 0.66, body], [0, 0.57, HALF - 0.2, 0.06, 0.25, 0.06, DARK]);
  if (patrol) boxes.push([-0.12, 1.06, -0.45, 0.18, 0.06, 0.12, "#3f74c9", BLINK], [0.12, 1.06, -0.45, 0.18, 0.06, 0.12, "#e04f5f", BLINK]);
  return boxes;
}

/** Box model for every transporter id. */
export const TRANSPORTER_BOX_MODELS: ReadonlyMap<string, readonly Box[]> = new Map([
  ...Object.entries(BUILDERS).map(([id, build]) => [id, build(LEGACY_TRANSPORTERS.find(t => t.id === id)?.widthM ?? 1.2)] as const),
  ...TRANSPORTERS.map(t => [t.id, isCreatureMount(t.id) ? creatureMountBoxes(t.id, t.widthM) : poweredTransporterParts(t.id, t.widthM).flatMap(part => part.boxes)] as const),
]);
