import type { GroundsDesign } from "../designTypes.js";
import { Land, ring } from "./land.js";

/** A garden of this width stands beside the next one; wide ground holds two or three. */
const ROOM_M = 8.2, HEDGE_M = 2, ARCH_M = 2.4;
/** Each garden has its own colour and its own figure in the middle. */
const ROOMS = [
  { roses: "red", hedge: "white-flowers", arch: "red", middle: "gv-bird-bath", bench: "white" },
  { roses: "yellow", hedge: "deep", arch: "yellow", middle: "gv-statue-cat-stone", bench: "teal" },
  { roses: "pink", hedge: "pink-flowers", arch: "pink", middle: "gv-topiary-spiral-green", bench: "coral" },
] as const;

/** Beside the way out: books to borrow, somebody who sleeps, or a bird house. */
const CORNER = ["gv-street-library-coral", "gv-cat-sleeping-ginger", "gv-bird-house-teal"] as const;
const BUSHES = ["white", "violet", "blue"] as const;

/** Quiet rose gardens behind hedges, to read or to talk with one person. */
export const ROSE_GARDEN: GroundsDesign = {
  id: "roses", name: { en: "Rose garden", th: "สวนกุหลาบ" }, minWidth: 8, minDepth: 9, kind: "place", colour: "#c8445f",
  draw(pen) {
    const rooms = Math.max(1, Math.floor((pen.width + 0.6) / ROOM_M)), width = pen.width / rooms;
    for (let i = 0; i < rooms; i += 1) {
      const { roses, hedge, arch, middle, bench } = ROOMS[(i + (rooms > 1 ? 0 : pen.pick.from([0, 1, 2]))) % ROOMS.length]!, land = new Land(pen), x = (i + 0.5) * width, z = pen.depth / 2, court = Math.min(width - 0.8, pen.depth - 2.2, 9), courtD = Math.min(pen.depth - 2.2, court * 1.4);
      pen.rug(["gravel", "#d9c39c"], x, z, 1.8, pen.depth); if (i) pen.rug(["gravel", "#d9c39c"], x - width / 2, z, width, 1.6);
      land.round(["gravel", "#d9c39c"], x, z, court, courtD); land.round(["soil"], x, z, court * 0.52); land.round(["slabs"], x, z, 1.7);
      pen.put(middle, x, z);
      ring(6, x, z, court * 0.19 + 0.1, court * 0.18, (px, pz) => pen.put(`gv-flowers-roses-${roses}`, px, pz), 1 / 12);
      for (const end of [-1, 1]) {
        const edge = end < 0 ? 1 : pen.depth - 0.6;
        pen.put(`gv-rose-arch-${arch}`, x, edge);
        for (const side of [-1, 1]) for (let px = ARCH_M / 2 + HEDGE_M / 2; px + HEDGE_M / 2 < width / 2; px += HEDGE_M) pen.put(`gv-hedge-low-straight-${hedge}`, x + side * px, edge);
        if (rooms === 1 || (i === 0 && end < 0) || (i === rooms - 1 && end > 0)) pen.put(`gv-bench-park-${bench}`, x + end * (court / 2 - 0.4), z, end < 0 ? 1 : 3);
      }
      pen.put(`gv-bench-park-${bench}`, x - court * 0.27, z - courtD * 0.38); pen.put("gv-stone-lantern", x + court * 0.32, z - courtD * 0.34);
      pen.put(CORNER[i % CORNER.length]!, x - court * 0.34, z + courtD * 0.33);
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) if (dz > 0 || pen.depth > 11) land.offer(`gv-bush-hydrangea-${BUSHES[i % BUSHES.length]!}`, x + dx * (width / 2 - 0.85), dz < 0 ? 2.1 : pen.depth - 1.6);
    }
    new Land(pen).wild(["gv-flowers-lavender", "gv-flowers-daisies-white", "gv-flowers-meadow"], Math.round(pen.width * pen.depth / 28));
  },
};
