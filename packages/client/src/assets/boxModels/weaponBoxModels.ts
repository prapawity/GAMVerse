import type { WeaponPresetId } from "@gammyverse/shared";
import type { Box } from "./boxModelTypes";

const STEEL = "#dfe9ed", DARK = "#302b35", GOLD = "#d7ae54";
type BladeStyle = { handle: string; guard: string; blade: string; accent: string; width?: number; length?: number };
const BLADES: Partial<Record<WeaponPresetId, BladeStyle>> = {
  "weapon-wado": { handle: "#eee9db", guard: "#d9c6a2", blade: STEEL, accent: "#f6f4e9" },
  "weapon-enma": { handle: "#713d8c", guard: GOLD, blade: STEEL, accent: "#ab7cc1" },
  "weapon-sandai": { handle: "#a43d3c", guard: GOLD, blade: STEEL, accent: "#e7c9a4" },
  "weapon-shusui": { handle: "#352d48", guard: GOLD, blade: "#454258", accent: "#ae4e65" },
  "weapon-yoru": { handle: DARK, guard: GOLD, blade: "#2a3034", accent: "#8caa92", width: 0.12, length: 0.53 },
  "weapon-gryphon": { handle: "#583b2a", guard: GOLD, blade: STEEL, accent: "#e6ca83", width: 0.09 },
  "weapon-kikoku": { handle: "#3a2f36", guard: "#cbb384", blade: "#aab9c6", accent: "#6c547c", length: 0.5 },
  "weapon-tanjiro": { handle: "#e8e3dc", guard: "#ba5148", blade: "#454b52", accent: "#9bd4ee" },
  "weapon-zenitsu": { handle: "#e8e3dc", guard: GOLD, blade: "#e9dfac", accent: "#ffcf42" },
  "weapon-inosuke": { handle: "#eae7df", guard: "#c7d0d2", blade: "#9eafb9", accent: "#5e7788", width: 0.09 },
  "weapon-rengoku": { handle: "#e8e4dc", guard: "#ee9341", blade: "#e9d8bf", accent: "#e95a37", width: 0.09 },
  "weapon-giyu": { handle: "#e8e4dc", guard: "#475564", blade: "#a8c4de", accent: "#497ec0" },
};
function blade(style: BladeStyle): Box[] {
  const length = style.length ?? 0.43, width = style.width ?? 0.065;
  return [[0, 0.08, 0.09, 0.045, 0.06, 0.18, style.handle], [0, 0.09, -0.01, 0.15, 0.035, 0.025, style.guard],
    [0, 0.09, -length / 2 - 0.025, width, 0.035, length, style.blade],
    [0, 0.11, -length / 2 - 0.025, width * 0.2, 0.008, length * 0.85, style.accent],
    [0, 0.09, -length - 0.035, width * 0.65, 0.025, 0.04, style.blade]];
}
export function weaponBoxes(id: WeaponPresetId): Box[] {
  const style = BLADES[id];
  if (style) {
    const parts = blade(style);
    if (id === "weapon-yoru") parts.push([0, 0.08, -0.01, 0.27, 0.055, 0.035, DARK]);
    if (id === "weapon-inosuke") for (let i = 0; i < 4; i++) parts.push([0.045, 0.09, -0.12 - i * 0.08, 0.035, 0.035, 0.025, "#9eafb9"]);
    return parts;
  }
  if (id.startsWith("weapon-saber-")) {
    const color = id === "weapon-saber-red" ? "#ff404c" : id === "weapon-saber-violet" ? "#bd6cff" : "#63dbff";
    return [[0, 0.08, 0.08, 0.06, 0.07, 0.19, DARK], [0, 0.09, -0.25, 0.055, 0.055, 0.49, color], [0, 0.105, -0.25, 0.02, 0.025, 0.46, "#f7ffff"]];
  }
  if (id === "weapon-bow") return [[0, 0.06, 0, 0.05, 0.09, 0.12, "#79502f"], [-0.16, 0.09, -0.04, 0.26, 0.04, 0.04, "#79502f"], [0.16, 0.09, -0.04, 0.26, 0.04, 0.04, "#79502f"], [-0.29, 0.09, 0.06, 0.04, 0.04, 0.2, "#79502f"], [0.29, 0.09, 0.06, 0.04, 0.04, 0.2, "#79502f"], [0, 0.1, 0.14, 0.6, 0.01, 0.01, "#ece5c8"], [0, 0.11, -0.08, 0.02, 0.02, 0.46, STEEL]];
  if (id === "weapon-murakumogiri") return [[0, 0.08, -0.13, 0.05, 0.06, 0.75, "#785033"], [0.03, 0.09, -0.49, 0.12, 0.05, 0.24, STEEL], [0.1, 0.09, -0.58, 0.12, 0.04, 0.06, STEEL], [0, 0.09, -0.36, 0.15, 0.03, 0.03, GOLD]];
  if (id === "weapon-halberd") return [[0, 0.08, -0.13, 0.05, 0.06, 0.75, "#785033"], [0, 0.09, -0.49, 0.17, 0.05, 0.18, STEEL], [0.11, 0.09, -0.45, 0.12, 0.04, 0.07, STEEL], [0, 0.09, -0.39, 0.15, 0.03, 0.03, GOLD]];
  if (id === "weapon-club") return [[0, 0.08, 0.05, 0.07, 0.07, 0.25, "#745039"], [0, 0.08, -0.25, 0.14, 0.14, 0.4, "#544137"], [0, 0.12, -0.26, 0.16, 0.03, 0.06, "#a59781"]];
  return [[0, 0.08, -0.12, 0.055, 0.06, 0.75, "#986b40"], [0, 0.08, -0.42, 0.075, 0.08, 0.1, GOLD]];
}
