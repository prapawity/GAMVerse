import { hexRgb, type Rgb } from "@gammyverse/shared";

/**
 * Day or evening. The world has no clock yet: the evening follows the look that the person chose for the app. The rest
 * of the view only reads the mood, so a real time of day can take the place of this function later.
 */
export type SkyMood = "day" | "evening";
export function skyMood(appLook: string | undefined, prefersDark: boolean): SkyMood {
  if (appLook === "dark" || appLook === "evening") return "evening";
  return appLook === "system" && prefersDark ? "evening" : "day";
}

export type FarLand = { dark: Rgb; middle: Rgb; light: Rgb; trunk: Rgb };
export type MoodColours = {
  /** From the horizon up to the top of the sky. */
  sky: readonly Rgb[];
  cloud: { light: Rgb; middle: Rgb; shade: Rgb };
  /** Rows of trees, wooded hills and far hills; the farther, the nearer to the colour of the air. */
  trees: FarLand; hills: FarLand; mountains: FarLand;
  haze: Rgb;
  /** What the light of the map is multiplied with. */
  light: { colour: Rgb; strength: number };
  ceiling: { board: Rgb; beam: Rgb };
};

const c = hexRgb;
export const MOODS: Readonly<Record<SkyMood, MoodColours>> = {
  day: {
    sky: ["#eaf6f7", "#c9e8f5", "#9fd2f0", "#74b9e8", "#4f9fdc", "#3786cc", "#2a70b6", "#235f9f"].map(c),
    cloud: { light: c("#ffffff"), middle: c("#e6f1fa"), shade: c("#b9d2e8") },
    trees: { dark: c("#1f4a2c"), middle: c("#2f6b35"), light: c("#4a8f3f"), trunk: c("#4a2d1a") },
    hills: { dark: c("#2f6650"), middle: c("#3f7d5c"), light: c("#5b9a68"), trunk: c("#2f5a48") },
    mountains: { dark: c("#4a7da3"), middle: c("#5b8fb4"), light: c("#79a9c8"), trunk: c("#4a7da3") },
    haze: c("#cfeaff"), light: { colour: c("#ffffff"), strength: 1 }, ceiling: { board: c("#e8d3ab"), beam: c("#7a4a24") },
  },
  evening: {
    sky: ["#ffb45e", "#f58b57", "#d9685f", "#a94f72", "#743f7c", "#4b3474", "#322963", "#231f50"].map(c),
    cloud: { light: c("#ffc98a"), middle: c("#d97b72"), shade: c("#8a4d7c") },
    trees: { dark: c("#14212f"), middle: c("#1e3340"), light: c("#35524e"), trunk: c("#1c1420") },
    hills: { dark: c("#2c2c50"), middle: c("#3a3560"), light: c("#54446f"), trunk: c("#2c2c50") },
    mountains: { dark: c("#5a3d70"), middle: c("#744a78"), light: c("#a0607a"), trunk: c("#5a3d70") },
    haze: c("#c97a66"), light: { colour: c("#ffc9a0"), strength: 0.72 }, ceiling: { board: c("#c99f6a"), beam: c("#5c341c") },
  },
};
