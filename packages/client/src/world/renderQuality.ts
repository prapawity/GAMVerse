export interface RenderQualitySettings {
  pixelRatio: number;
  shadows: boolean;
}

/** Highest render resolution on dense (Retina) screens: 1.5× keeps text and edges crisp at ~25% fewer pixels than 1.75×. */
export const MAX_PIXEL_RATIO = 1.5;
/** How often the shadow map is redrawn; every frame redrew all static casters for shadows that barely change. */
export const SHADOW_REFRESH_INTERVAL_MS = 200;

export function renderQualitySettings(devicePixelRatio: number, powerSaver: boolean): RenderQualitySettings {
  const safeRatio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return { pixelRatio: Math.min(safeRatio, powerSaver ? 1 : MAX_PIXEL_RATIO), shadows: !powerSaver };
}
