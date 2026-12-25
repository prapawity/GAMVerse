import { paintGroundOverview, paintGroundTile, planGround, type GroundPlan, type GroundView } from "@gammyverse/shared/surfaces";

export type GroundSource = Parameters<typeof planGround>[0];
/** One picture of the ground: a sharp square of it, or the whole map small, or only a part of that one. */
export type GroundJob = { kind: "tile"; column: number; row: number } | { kind: "overview"; pxPerM: number; rows?: readonly [from: number, to: number]; columns?: readonly [from: number, to: number] };
/** Row by row from the north-west, four bytes per pixel. */
export type GroundPicture = Uint8ClampedArray<ArrayBuffer>;

/** Messages to the painting thread. Each user of it has a number and its own map. */
export type GroundOrder = { user: number; source: GroundSource; view: GroundView } | { user: number; id: number; job: GroundJob } | { user: number; leave: true };
export type GroundDelivery = { id: number; picture: GroundPicture };

export function paintGroundJob(plan: GroundPlan, view: GroundView, job: GroundJob): GroundPicture {
  const pixels = job.kind === "tile" ? paintGroundTile(plan, job.column, job.row, view) : paintGroundOverview(plan, job.pxPerM, job.rows?.[0], job.rows?.[1], view, job.columns).pixels;
  const picture = new Uint8ClampedArray(pixels.length * 4), words = new Uint32Array(picture.buffer);
  // Bytes are red, green, blue, opacity; read as one number on a little-endian machine that is opacity first.
  for (let i = 0; i < pixels.length; i += 1) { const colour = pixels[i]!; words[i] = 0xff000000 | ((colour & 255) << 16) | (colour & 0xff00) | (colour >> 16); }
  return picture;
}
