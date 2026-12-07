import type { RoomLayoutZone } from "@gammyverse/shared";

// Pixel floor tiles per room type, painted in code at the sprite grid
// (32 px = 1 m), so floors, props and walls read as one pixel set.
// One canvas tile covers FLOOR_TILE_M metres and repeats seamlessly.
export const FLOOR_TILE_M = 2;
export const FLOOR_PX_PER_M = 32;
const TILE_PX = FLOOR_TILE_M * FLOOR_PX_PER_M;

export type FloorFinish = "parquet" | "carpet" | "stone" | "checker" | "planks" | "mosaic" | "deck";

/** Floor for a generated room, told apart by zone kind and id like the wall finishes. */
export function floorFinishFor(zone: Pick<RoomLayoutZone, "id" | "kind">): FloorFinish {
  if (zone.kind === "restroom" || zone.id.startsWith("shared-restroom-")) return "mosaic";
  if (zone.id === "shared-lobby" || zone.id === "shared-townhall") return "deck";
  if (zone.id === "shared-cafeteria") return "checker";
  if (zone.id === "shared-lounge") return "planks";
  if (zone.kind === "meeting") return "carpet";
  // Private rooms pick one of four floors from their id, so neighbouring rooms differ but each room stays the same.
  return PRIVATE_FLOORS[hashId(zone.id) % PRIVATE_FLOORS.length]!;
}

const PRIVATE_FLOORS: readonly FloorFinish[] = ["parquet", "carpet", "planks", "deck"];
function hashId(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

type Rgb = [number, number, number];
const toRgb = (hex: string): Rgb => { const v = Number.parseInt(hex.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
const shade = ([r, g, b]: Rgb, k: number) => `rgb(${Math.min(255, Math.round(r * k))},${Math.min(255, Math.round(g * k))},${Math.min(255, Math.round(b * k))})`;

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => ((state = (state * 1664525 + 1013904223) >>> 0) / 0x1_0000_0000);
}

type Painter = (ctx: CanvasRenderingContext2D, base: Rgb, random: () => number) => void;
const PAINTERS: Record<FloorFinish, Painter> = {
  // Staggered oak strips with dark seams: the homely studio floor.
  parquet(ctx, base, random) {
    const strip = 8, length = 32;
    for (let x = 0; x < TILE_PX; x += strip) {
      const offset = (x / strip) % 2 ? length / 2 : 0;
      for (let y = -length; y < TILE_PX; y += length) {
        ctx.fillStyle = shade(base, 0.88 + random() * 0.18);
        ctx.fillRect(x, y + offset, strip, length);
        ctx.fillStyle = shade(base, 0.68);
        ctx.fillRect(x, y + offset + length - 1, strip, 1);
      }
      ctx.fillStyle = shade(base, 0.7);
      ctx.fillRect(x + strip - 1, 0, 1, TILE_PX);
    }
  },
  // Soft dithered carpet for meeting rooms.
  carpet(ctx, base, random) {
    ctx.fillStyle = shade(base, 0.95);
    ctx.fillRect(0, 0, TILE_PX, TILE_PX);
    for (let y = 0; y < TILE_PX; y += 1) for (let x = (y % 2); x < TILE_PX; x += 2) {
      if (random() < 0.35) { ctx.fillStyle = shade(base, random() < 0.5 ? 0.86 : 1.06); ctx.fillRect(x, y, 1, 1); }
    }
  },
  // Large 1 m stone slabs with grout, each slab slightly different.
  stone(ctx, base, random) {
    const slab = FLOOR_PX_PER_M;
    for (let y = 0; y < TILE_PX; y += slab) for (let x = 0; x < TILE_PX; x += slab) {
      ctx.fillStyle = shade(base, 0.93 + random() * 0.12);
      ctx.fillRect(x, y, slab, slab);
      ctx.fillStyle = shade(base, 1.08);
      ctx.fillRect(x + 1, y + 1, slab - 3, 1);
      ctx.fillStyle = shade(base, 0.74);
      ctx.fillRect(x, y + slab - 1, slab, 1);
      ctx.fillRect(x + slab - 1, y, 1, slab);
    }
  },
  // Half-metre checkerboard, café style.
  checker(ctx, base) {
    const cell = 16;
    for (let y = 0; y < TILE_PX; y += cell) for (let x = 0; x < TILE_PX; x += cell) {
      ctx.fillStyle = ((x + y) / cell) % 2 ? shade(base, 0.72) : shade(base, 1.12);
      ctx.fillRect(x, y, cell, cell);
    }
  },
  // Long horizontal floorboards for the lounge.
  planks(ctx, base, random) {
    const board = 8;
    for (let y = 0; y < TILE_PX; y += board) {
      let x = -Math.floor(random() * 24);
      while (x < TILE_PX) {
        const length = 24 + Math.floor(random() * 24);
        ctx.fillStyle = shade(base, 0.84 + random() * 0.2);
        ctx.fillRect(x, y, length, board);
        ctx.fillStyle = shade(base, 0.64);
        ctx.fillRect(x + length - 1, y, 1, board);
        x += length;
      }
      ctx.fillStyle = shade(base, 0.62);
      ctx.fillRect(0, y + board - 1, TILE_PX, 1);
    }
  },
  // Ship deck: 1 m steel plates with a raised tread pattern and darker seams.
  deck(ctx, base, random) {
    const plate = FLOOR_PX_PER_M;
    for (let y = 0; y < TILE_PX; y += plate) for (let x = 0; x < TILE_PX; x += plate) {
      ctx.fillStyle = shade(base, 0.9 + random() * 0.08);
      ctx.fillRect(x, y, plate, plate);
      ctx.fillStyle = shade(base, 1.1);
      for (let ty = 3; ty < plate - 3; ty += 6) for (let tx = 3 + (ty % 12 ? 3 : 0); tx < plate - 3; tx += 6) ctx.fillRect(x + tx, y + ty, 2, 1);
      ctx.fillStyle = shade(base, 0.62);
      ctx.fillRect(x, y + plate - 1, plate, 1);
      ctx.fillRect(x + plate - 1, y, 1, plate);
    }
  },
  // Small 25 cm glazed tiles for restrooms.
  mosaic(ctx, base, random) {
    const cell = 8;
    ctx.fillStyle = shade(base, 0.75);
    ctx.fillRect(0, 0, TILE_PX, TILE_PX);
    for (let y = 0; y < TILE_PX; y += cell) for (let x = 0; x < TILE_PX; x += cell) {
      ctx.fillStyle = shade(base, 1 + random() * 0.12);
      ctx.fillRect(x, y, cell - 1, cell - 1);
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(x + 1, y + 1, 2, 1);
    }
  },
};

const cache = new Map<string, HTMLCanvasElement>();
/** One seamless FLOOR_TILE_M tile for a finish in the room's own floor colour. */
export function floorFinishCanvas(finish: FloorFinish, colourHex: string): HTMLCanvasElement | null {
  const key = `${finish}|${colourHex}`;
  const cached = cache.get(key);
  if (cached) return cached;
  if (typeof document === "undefined" || !/^#[0-9a-f]{6}$/i.test(colourHex)) return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = TILE_PX;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  PAINTERS[finish](ctx, toRgb(colourHex), seeded(key.length * 2654435761));
  cache.set(key, canvas);
  return canvas;
}
