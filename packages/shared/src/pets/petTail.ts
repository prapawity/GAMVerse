import { hexRgb as rgb, type Rgb } from "../voxelArt/artColour.js";
import { BALL, HARD, SOFT, type Clay } from "./clay.js";
import type { Tail } from "./petLook.js";

/**
 * How far a tail swings to one side. From the front, one straight behind the head would look like a horn on it; from
 * behind it lies before the rump, a little out of the middle.
 */
const ASIDE = { front: 1, back: 0.3, side: 0, round: 0 } as const;
/** The train of a peacock: eyes on rays around a point below the middle of the fan. */
const EYE_RING = 0.55, RAYS = 9, EYE_BLUE = rgb("#2b5fd0"), EYE_GOLD = rgb("#f2c14e");

/** Tails hang on a joint at (0, y, z) and reach backward. */
export function paintTail(clay: Clay, y: number, z: number, { kind, c, c2 = c, size = 1 }: Tail): void {
  const aside = ASIDE[clay.view], tipped = (from: number) => (t: number): Rgb => (t > from ? c2 : c);
  switch (kind) {
    case "monkey": clay.tube([[0, y - 1, z + 1, 1.1], [aside * 4, y - 1, z - 5, 1.1], [aside * 9, y + 3, z - 8.4, 1.1], [aside * 9.6, y + 6.6, z - 7, 1.1], [aside * 8, y + 6, z - 5, 1]], c); break;
    case "stub": clay.tube([[0, y, z + 1, 1.6], [0, y + 1, z - 1.8, 1.1]], c2); break;
    case "long": clay.tube([[0, y - 1, z + 1, 1.2], [aside * 2, y, z - 3, 1.2], [aside * 6, y + 3, z - 5, 1.1], [aside * 8, y + 7, z - 4, 1]], tipped(0.7)); break;
    case "ringed": clay.tube([[0, y - 1, z + 1, 1.5], [aside * 3, y, z - 4, 2], [aside * 7, y + 3, z - 6.4, 2.2], [aside * 9, y + 6, z - 6, 1.6]], (t) => (Math.floor(t * 6) & 1 ? c2 : c)); break;
    case "bushy": clay.tube([[0, y - 1, z + 1, 1.3 * size], [aside * 3, y - 0.6, z - 3.4 * size, 2.6 * size], [aside * 7.4, y + 3 * size, z - 7 * size, 3 * size], [aside * 9.4, y + 7 * size, z - 8 * size, 1.4 * size]], tipped(0.68)); break;
    case "tuft": clay.tube([[0, y, z + 1, 0.8], [0, y - 1, z - 2.4, 0.8], [0, y - 4.4, z - 3.4, 0.8]], c).solid([-1.6, y - 7, z - 5], [1.6, y - 3.4, z - 2], BALL + 0.4, c2); break;
    // A ring with a loose end, turned toward whoever looks at it.
    case "curl": { const flank = clay.view === "side", loop = [[0, 0], [2.6, 0.6], [3.2, 3], [1.4, 5], [-1.2, 4.4], [-1.6, 2.4], [0.2, 2]] as const; clay.tube(loop.map(([u, v], i) => (flank ? [0, y + v, z - 3 + (i ? -u : 3), 0.6] : [u, y + v, z - 0.6 - i * 0.3, 0.6])), c); break; }
    case "flat": clay.solid([-3.4, y - 3, z - 9], [3.4, y - 1, z + 1], SOFT, (_p, _q, _r, x, _y, pz) => ((x + pz) & 1 ? c2 : c)); break;
    case "puff": clay.solid([-2.4 * size, y - 2 * size, z - 3 * size], [2.4 * size, y + 2.8 * size, z + 1], BALL + 0.3, c); break;
    case "thick": clay.tube([[0, y - 1, z + 2, 3.4, 3], [aside * 4, y - 2, z - 3, 2.4], [aside * 9, y - 2.4, z - 7, 1.5], [aside * 11, y - 1, z - 10, 0.8]], (_t, _x, py) => (py < y - 3 ? c2 : c)); break;
    case "club": clay.tube([[0, y - 1, z + 2, 2.4], [aside * 6, y - 2, z - 3, 1.6], [aside * 11, y - 2, z - 6, 1.2]], c).solid([aside * 12 - 3, y - 4, z - 10], [aside * 12 + 3, y, z - 5.4], SOFT, c2); break;
    case "spiked": clay.tube([[0, y - 1, z + 2, 3.2, 3], [aside * 5, y - 2, z - 3, 2.2], [aside * 10, y - 3, z - 8, 1]], c); for (const s of [-1, 1]) clay.tube([[aside * 7 + s, y - 2, z - 5, 0.9], [aside * 7 + s * 3.4, y + 1.4, z - 6, 0.6]], c2).tube([[aside * 10 + s * 0.8, y - 3, z - 7.4, 0.9], [aside * 10 + s * 3, y + 0.4, z - 9, 0.6]], c2); break;
    case "arrow": clay.tube([[0, y - 1, z + 1, 1], [aside * 5, y - 1, z - 4, 0.8], [aside * 9, y + 3, z - 6, 0.7]], c); for (let i = 0; i < 4; i += 1) clay.solid([aside * 9 - 2.6 + i * 0.7, y + 3 + i, z - 7], [aside * 9 + 2.6 - i * 0.7, y + 4 + i, z - 5.6], HARD, c2); break;
    // An S: out from the hips, up along the back, and away from the head again.
    case "squirrel": clay.tube([[0, y - 3, z + 1, 1.4], [aside * 4, y - 3, z - 3.4, 2.4], [aside * 7, y + 2, z - 5.6, 3], [aside * 8.4, y + 7, z - 3.4, 3.1], [aside * 9.4, y + 11.6, z - 4, 2.7], [aside * 11.4, y + 13, z - 7.4, 1.6]], (t, x, _py, pz) => (t > 0.86 || (clay.view === "side" ? pz + 0.5 > z - 3.6 && t > 0.3 : Math.abs(x + 0.5 - aside * 8.4) < 1 && t > 0.4) ? c2 : c)); break;
    case "feathers": for (const [px, up] of [[0, 1.6], [2, 0.6], [-2, 0.6]] as const) clay.tube([[px * 0.5, y, z + 1, 1.2], [px, y + up, z - 4.4, 1]], tipped(0.6)); break;
    case "plume": for (const [px, up, far, colour] of [[0, 8, 5, c], [1.6, 7, 6.6, c2], [-1.6, 7, 6.6, c2], [0, 5, 7.4, c]] as const) clay.tube([[px * 0.3, y - 1, z + 1, 1.4], [px, y + up, z - far * 0.6, 1.4], [px * 1.4, y + up - 3, z - far - 1.6, 0.8]], colour); break;
    // Fins of the sea: upright for fish, crescent for sharks, flat for whales and seals.
    case "fish": clay.tube([[0, y, z + 1.6, 1.8, 2.4], [0, y, z - 1, 1.1, 2]], c); for (const s of [-1, 1]) clay.tube([[0, y, z - 1, 1.1, 1.6], [0, y + s * 3.6, z - 5, 1.1, 1.5]], tipped(0.7)); clay.tube([[0, y, z - 1, 0.9], [0, y, z - 4, 0.9, 1.6]], c); break;
    case "shark": clay.tube([[0, y, z + 2, 2.2, 2.4], [0, y, z - 2, 1.2, 1.3]], c).tube([[0, y, z - 2, 1, 1.4], [0, y + 6, z - 6, 0.8]], c).tube([[0, y, z - 2, 1, 1.3], [0, y - 3, z - 4.6, 0.8]], c2); break;
    case "fluke": { const up = clay.view === "front" ? -3 : 1; clay.tube([[0, y, z + 2, 2.6, 2], [0, y + up, z - 2, 1.4, 1.1]], c).tubes([[0.4, y + up, z - 2, 1.4, 1], [4.6, y + up + 0.8, z - 5, 1.5, 0.9]], tipped(0.8)); break; }
    case "sting": clay.tube([[0, y, z + 1, 1.4], [0, y - 1, z - 2.4, 0.6]], c2); break;
    case "eyes": {
      const feather = (p: number, q: number, x: number, v: number): Rgb | null => {
        const ring = Math.hypot(p, q + EYE_RING), angle = Math.atan2(q + EYE_RING, p), ray = Math.abs(((angle * RAYS) / Math.PI) % 1 - 0.5) < 0.24;
        return q < -0.5 && Math.abs(p) > 0.5 ? null : ring > 1.02 && ring < 1.3 && ray ? EYE_BLUE : ring > 0.94 && ring < 1.38 && ray ? EYE_GOLD : (x + v) % 5 === 0 ? c2 : c;
      };
      // From the side the fan is seen at a slant: its near half stands behind the pet.
      if (clay.view === "side") clay.solid([-1.6, y - 6, z - 9], [1.6, y + 14, z + 3], BALL + 0.2, (_p, q, r, _x, v, pz) => feather(r, q, pz, v));
      else clay.solid([-13, y - 6, z - 2.6], [13, y + 14, z - 0.6], BALL + 0.2, (p, q, _r, x, v) => feather(p, q, x, v));
      break;
    }
  }
}
