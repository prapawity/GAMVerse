import * as THREE from "three";
import type { RoomWallFinish } from "@gammyverse/shared";

// Procedural wall surfaces drawn once on canvases, so no extra asset packs ship.
// Both the 3D walls and the 2D map draw from these same tiles.
/** Metres covered by one texture tile. */
export const WALL_TEXTURE_TILE_M = 1.2;
const WALL_TEXTURE_PX = 256;

export type Painter = (ctx: CanvasRenderingContext2D, size: number, random: () => number) => void;

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => ((state = (state * 1664525 + 1013904223) >>> 0) / 0x1_0000_0000);
}

function speckle(ctx: CanvasRenderingContext2D, size: number, random: () => number, count: number, alpha: number) {
  for (let i = 0; i < count; i += 1) {
    const shade = random() < 0.5 ? 0 : 255;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${alpha * random()})`;
    ctx.fillRect(random() * size, random() * size, 1 + random() * 2, 1 + random() * 2);
  }
}

export const PAINTERS: Record<Exclude<RoomWallFinish, "wainscot">, Painter> = {
  // Smooth painted plaster with soft trowel marks; the wall colour shows through.
  plaster(ctx, size, random) {
    ctx.fillStyle = "#f4f4f2";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 40; i += 1) {
      ctx.fillStyle = `rgba(0,0,0,${0.015 + random() * 0.02})`;
      ctx.beginPath();
      ctx.ellipse(random() * size, random() * size, 10 + random() * 30, 4 + random() * 10, random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    speckle(ctx, size, random, 900, 0.06);
  },
  // Running-bond red brick with light mortar, 6 courses per tile (~20 cm each).
  brick(ctx, size, random) {
    ctx.fillStyle = "#cfc6b8";
    ctx.fillRect(0, 0, size, size);
    const rows = 6;
    const perRow = 3;
    const rowH = size / rows;
    const brickW = size / perRow;
    const mortar = 3;
    for (let row = 0; row < rows; row += 1) {
      const offset = row % 2 ? brickW / 2 : 0;
      for (let col = -1; col <= perRow; col += 1) {
        const r = 150 + random() * 45;
        const g = 62 + random() * 25;
        const b = 45 + random() * 18;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(col * brickW + offset + mortar / 2, row * rowH + mortar / 2, brickW - mortar, rowH - mortar);
        ctx.fillStyle = "rgba(0,0,0,0.12)";
        ctx.fillRect(col * brickW + offset + mortar / 2, (row + 1) * rowH - mortar / 2 - 3, brickW - mortar, 3);
      }
    }
    speckle(ctx, size, random, 1500, 0.15);
  },
  // Horizontal timber siding boards with grain lines and a shadow lip per board.
  wood(ctx, size, random) {
    const boards = 8;
    const boardH = size / boards;
    for (let board = 0; board < boards; board += 1) {
      const base = 130 + random() * 30;
      ctx.fillStyle = `rgb(${base},${base * 0.66},${base * 0.4})`;
      ctx.fillRect(0, board * boardH, size, boardH);
      for (let line = 0; line < 6; line += 1) {
        ctx.strokeStyle = `rgba(60,30,10,${0.1 + random() * 0.15})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const y = board * boardH + random() * boardH;
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.3, y + (random() - 0.5) * 4, size * 0.7, y + (random() - 0.5) * 4, size, y);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(40,20,5,0.45)";
      ctx.fillRect(0, (board + 1) * boardH - 2, size, 2);
      ctx.fillStyle = "rgba(255,230,190,0.18)";
      ctx.fillRect(0, board * boardH, size, 1);
    }
  },
  // Irregular fieldstone courses in warm greys.
  stone(ctx, size, random) {
    ctx.fillStyle = "#6f6a62";
    ctx.fillRect(0, 0, size, size);
    const rows = 5;
    const rowH = size / rows;
    for (let row = 0; row < rows; row += 1) {
      let x = row % 2 ? -size * 0.15 : 0;
      while (x < size) {
        const w = size * (0.18 + random() * 0.22);
        const grey = 150 + random() * 55;
        ctx.fillStyle = `rgb(${grey},${grey * 0.97},${grey * 0.9})`;
        ctx.beginPath();
        ctx.roundRect(x + 2, row * rowH + 2 + random() * 2, w - 4, rowH - 5 - random() * 3, 7);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        ctx.fillRect(x + 5, row * rowH + 4, w - 12, 2);
        // Wrap the stone onto the left edge so the tile repeats seamlessly.
        if (x + w > size) {
          ctx.fillStyle = `rgb(${grey},${grey * 0.97},${grey * 0.9})`;
          ctx.beginPath();
          ctx.roundRect(x - size + 2, row * rowH + 2, w - 4, rowH - 6, 7);
          ctx.fill();
        }
        x += w;
      }
    }
    speckle(ctx, size, random, 1800, 0.18);
  },
  // Square glazed tiles with thin grout, like a bathroom.
  // Spaceship bulkhead: brushed steel plates with dark seams, rivets at the corners and a cyan guide stripe.
  hull(ctx, size, random) {
    ctx.fillStyle = "#9aa3ad";
    ctx.fillRect(0, 0, size, size);
    const plate = size / 2;
    for (let y = 0; y < size; y += plate) for (let x = 0; x < size; x += plate) {
      ctx.fillStyle = `rgba(255,255,255,${0.04 + random() * 0.08})`;
      ctx.fillRect(x + 2, y + 2, plate - 4, plate - 4);
      ctx.fillStyle = "rgba(20,28,38,0.55)";
      ctx.fillRect(x, y, plate, 2);
      ctx.fillRect(x, y, 2, plate);
      ctx.fillStyle = "rgba(20,28,38,0.45)";
      for (const [rx, ry] of [[6, 6], [plate - 9, 6], [6, plate - 9], [plate - 9, plate - 9]]) ctx.fillRect(x + rx!, y + ry!, 3, 3);
    }
    for (let i = 0; i < 60; i += 1) {
      ctx.fillStyle = `rgba(255,255,255,${random() * 0.05})`;
      ctx.fillRect(0, random() * size, size, 1);
    }
    ctx.fillStyle = "#6fe3ff";
    ctx.fillRect(0, Math.round(size * 0.62), size, 4);
  },
  // Cabin interior: soft white padded panels with rounded seams and a thin cyan accent line.
  panel(ctx, size, random) {
    ctx.fillStyle = "#eef1f4";
    ctx.fillRect(0, 0, size, size);
    const cols = 2;
    const w = size / cols;
    for (let col = 0; col < cols; col += 1) {
      ctx.fillStyle = `rgba(0,0,0,${0.02 + random() * 0.02})`;
      ctx.fillRect(col * w + 4, 4, w - 8, size - 8);
      ctx.fillStyle = "rgba(60,75,95,0.22)";
      ctx.fillRect(col * w, 0, 2, size);
    }
    ctx.fillStyle = "rgba(60,75,95,0.2)";
    ctx.fillRect(0, Math.round(size * 0.48), size, 2);
    ctx.fillStyle = "rgba(111,227,255,0.8)";
    ctx.fillRect(0, Math.round(size * 0.48) + 3, size, 2);
    speckle(ctx, size, random, 300, 0.03);
  },
  tile(ctx, size, random) {
    ctx.fillStyle = "#c9cfd1";
    ctx.fillRect(0, 0, size, size);
    const count = 8;
    const cell = size / count;
    for (let y = 0; y < count; y += 1) {
      for (let x = 0; x < count; x += 1) {
        const v = 238 + random() * 14;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x * cell + 1.5, y * cell + 1.5, cell - 3, cell - 3);
        ctx.fillStyle = "rgba(255,255,255,0.5)";
        ctx.fillRect(x * cell + 3, y * cell + 3, cell * 0.5, 2);
      }
    }
  },
};

/** Vertical timber panelling for the lower part of a wainscot wall. */
export const paintPanel: Painter = (ctx, size, random) => {
  ctx.fillStyle = "#f2efe8";
  ctx.fillRect(0, 0, size, size);
  const panels = 4;
  const w = size / panels;
  for (let i = 0; i < panels; i += 1) {
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.fillRect(i * w, 0, 3, size);
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.fillRect(i * w + 3, 0, 2, size);
  }
  speckle(ctx, size, random, 300, 0.04);
};

const canvasCache = new Map<string, HTMLCanvasElement>();
/** Raw canvas tile for a finish (2D map patterns use this directly). */
export function wallFinishCanvas(key: string, painter: Painter): HTMLCanvasElement | null {
  const cached = canvasCache.get(key);
  if (cached) return cached;
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = WALL_TEXTURE_PX;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  painter(ctx, WALL_TEXTURE_PX, seeded(key.length * 7919));
  canvasCache.set(key, canvas);
  return canvas;
}

const textureCache = new Map<string, THREE.Texture>();
export function finishTexture(key: string, painter: Painter): THREE.Texture | null {
  const cached = textureCache.get(key);
  if (cached) return cached;
  const canvas = wallFinishCanvas(key, painter);
  if (!canvas) return null;
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  textureCache.set(key, texture);
  return texture;
}

