import * as THREE from "three";

// Deep space around the ship (docs/SPACESHIP_THEME_PLAN.md, Phase A). Painted once on a canvas: the 3D view uses it as
// an equirectangular scene background (no geometry), the 2D view tiles a small star pattern outside the map.
const PANORAMA_WIDTH_PX = 2048;
const PANORAMA_HEIGHT_PX = 1024;
const PANORAMA_STAR_COUNT = 2600;
const TILE_SIZE_PX = 256;
const TILE_STAR_COUNT = 70;
const SPACE_COLOR_TOP = "#03050f";
const SPACE_COLOR_HORIZON = "#0b1330";
const NEBULAE = [
  { x: 0.18, y: 0.38, r: 0.22, color: "rgba(120, 70, 190, 0.22)" },
  { x: 0.62, y: 0.3, r: 0.18, color: "rgba(40, 140, 190, 0.18)" },
  { x: 0.86, y: 0.55, r: 0.14, color: "rgba(190, 80, 120, 0.14)" },
] as const;
const PLANET = { x: 0.42, y: 0.66, r: 0.075, lit: "#d9a86b", dark: "#2a1a24", rim: "rgba(255, 210, 160, 0.35)" } as const;

/** Small deterministic PRNG so the sky is the same for everyone. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function paintStars(ctx: CanvasRenderingContext2D, width: number, height: number, count: number, seed: number) {
  const random = seeded(seed);
  for (let index = 0; index < count; index += 1) {
    const x = Math.floor(random() * width);
    const y = Math.floor(random() * height);
    const bright = random();
    const size = bright > 0.985 ? 2 : 1;
    const tint = random();
    ctx.fillStyle = tint > 0.85 ? `rgba(255, 214, 170, ${0.5 + bright / 2})` : tint > 0.7 ? `rgba(170, 200, 255, ${0.5 + bright / 2})` : `rgba(255, 255, 255, ${0.35 + bright * 0.65})`;
    ctx.fillRect(x, y, size, size);
  }
}

export function paintSpacePanorama(canvas: HTMLCanvasElement) {
  canvas.width = PANORAMA_WIDTH_PX;
  canvas.height = PANORAMA_HEIGHT_PX;
  const ctx = canvas.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, PANORAMA_HEIGHT_PX);
  sky.addColorStop(0, SPACE_COLOR_TOP);
  sky.addColorStop(0.5, SPACE_COLOR_HORIZON);
  sky.addColorStop(1, SPACE_COLOR_TOP);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, PANORAMA_WIDTH_PX, PANORAMA_HEIGHT_PX);
  for (const nebula of NEBULAE) {
    const cx = nebula.x * PANORAMA_WIDTH_PX, cy = nebula.y * PANORAMA_HEIGHT_PX, r = nebula.r * PANORAMA_WIDTH_PX;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    glow.addColorStop(0, nebula.color);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  paintStars(ctx, PANORAMA_WIDTH_PX, PANORAMA_HEIGHT_PX, PANORAMA_STAR_COUNT, 7);
  // A planet below the deck horizon, lit from one side.
  const px = PLANET.x * PANORAMA_WIDTH_PX, py = PLANET.y * PANORAMA_HEIGHT_PX, pr = PLANET.r * PANORAMA_WIDTH_PX;
  const body = ctx.createRadialGradient(px - pr * 0.45, py - pr * 0.45, pr * 0.1, px, py, pr);
  body.addColorStop(0, PLANET.lit);
  body.addColorStop(1, PLANET.dark);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PLANET.rim;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px, py, pr + 2, Math.PI * 0.9, Math.PI * 1.6); ctx.stroke();
  return canvas;
}

let backgroundTexture: THREE.CanvasTexture | null = null;
/** Shared equirectangular background; never disposed with a scene. */
export function spaceBackgroundTexture(): THREE.Texture {
  if (backgroundTexture) return backgroundTexture;
  backgroundTexture = new THREE.CanvasTexture(paintSpacePanorama(document.createElement("canvas")));
  backgroundTexture.mapping = THREE.EquirectangularReflectionMapping;
  backgroundTexture.colorSpace = THREE.SRGBColorSpace;
  return backgroundTexture;
}

let starTile: HTMLCanvasElement | null = null;
/** A seamless star tile for the 2D view's outside area. */
export function spaceStarTile(): HTMLCanvasElement {
  if (starTile) return starTile;
  starTile = document.createElement("canvas");
  starTile.width = TILE_SIZE_PX;
  starTile.height = TILE_SIZE_PX;
  const ctx = starTile.getContext("2d")!;
  ctx.fillStyle = SPACE_COLOR_TOP;
  ctx.fillRect(0, 0, TILE_SIZE_PX, TILE_SIZE_PX);
  paintStars(ctx, TILE_SIZE_PX, TILE_SIZE_PX, TILE_STAR_COUNT, 11);
  return starTile;
}
