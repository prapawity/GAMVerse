import type { Box } from "../../assets/boxModels/boxModelTypes";
import { MAP2D_VERTICAL_LIFT_RATIO } from "./map2dProjection";
import { boxModelBoxes } from "../../assets/boxModels/boxModels";
import { animatedBoxParts, blinkOn, glowStrength, steamState, swayOffsetArtPx } from "./boxModelAnimation2d";

// Draws a prop's 3D box model in the 2D map's 3/4 view (top face plus south-facing front face), so the 2D map shows
// exactly the 3D model and turns with the prop in 90° steps. Units are metres around the prop's ground centre;
// screen y grows south and height lifts by MAP2D_VERTICAL_LIFT_RATIO, matching worldToScreen.
const FRONT_SHADE = 0.72;
const ART_PX_PER_M = 32;
const OUTLINE_DARKEN = 0.38;
const FRONT_BASE_DARKEN = 0.7;
const HIGHLIGHT = "rgba(255, 255, 255, 0.55)";
const SHADOW = "rgba(28, 20, 48, 0.34)";
const SHADOW_SOFT = "rgba(28, 20, 48, 0.16)";
const CONTACT_SHADOW_OFFSET_PX = 3;
const RIM = "rgba(255, 255, 255, 0.35)";
const CREASE = "rgba(0, 0, 0, 0.18)";
const QUARTER_RAD = Math.PI / 2;

export type BoxFace = { left: number; top: number; right: number; bottom: number; color: string; front: boolean };

/** Nearest quarter turn (0..3) for a prop yaw; the 2D map shows the four facings. */
export const quarterTurn = (rotationRad: number) => ((Math.round(rotationRad / QUARTER_RAD) % 4) + 4) % 4;

/** Turns boxes by quarter turns around y, the same way the 3D object's rotation.y does. */
export function turnBoxes(boxes: readonly Box[], quarter: number): Box[] {
  const cos = [1, 0, -1, 0][quarter]!, sin = [0, 1, 0, -1][quarter]!;
  return boxes.map(([x, y, z, w, h, d, color]) => [x * cos + z * sin, y, -x * sin + z * cos, quarter % 2 ? d : w, h, quarter % 2 ? w : d, color]);
}

/**
 * Paint order for boxes seen from the south and above: a box wholly behind another (in z) or wholly below it (in y)
 * paints first. Boxes that interpenetrate (a headboard standing in a bed base) fall back to lower top first, then
 * further back first.
 */
export function paintOrder(boxes: readonly Box[]): Box[] {
  const rank = (box: Box) => [box[1] + box[4], box[2] + box[5] / 2] as const;
  const byRank = [...boxes].sort((a, b) => rank(a)[0] - rank(b)[0] || rank(a)[1] - rank(b)[1]);
  const before = (a: Box, b: Box) => {
    const overlapX = a[0] - a[3] / 2 < b[0] + b[3] / 2 && b[0] - b[3] / 2 < a[0] + a[3] / 2;
    if (!overlapX) return false;
    return a[2] + a[5] / 2 <= b[2] - b[5] / 2 + 1e-6 || a[1] + a[4] <= b[1] + 1e-6;
  };
  // Kahn's topological sort over the "must paint first" relation (built once, O(n²)); voxel models have thousands of
  // boxes, and rescanning every pair for each pick (O(n³)) froze the 2D map for tens of seconds.
  const n = byRank.length;
  const after: number[][] = Array.from({ length: n }, () => []);
  const blockers = new Int32Array(n);
  // `before` needs overlapping x spans, so sweep boxes by left edge and compare only pairs whose spans meet.
  const byLeft = Array.from({ length: n }, (_, i) => i).sort((i, j) => (byRank[i]![0] - byRank[i]![3] / 2) - (byRank[j]![0] - byRank[j]![3] / 2));
  const edge = (from: number, to: number) => { after[from]!.push(to); blockers[to]! += 1; };
  for (let a = 0; a < n; a += 1) {
    const i = byLeft[a]!, right = byRank[i]![0] + byRank[i]![3] / 2;
    for (let b = a + 1; b < n; b += 1) {
      const j = byLeft[b]!;
      if (byRank[j]![0] - byRank[j]![3] / 2 >= right) break;
      const ij = before(byRank[i]!, byRank[j]!), ji = before(byRank[j]!, byRank[i]!);
      if (ij && !ji) edge(i, j); else if (ji && !ij) edge(j, i);
    }
  }
  const placed: Box[] = [];
  const done = new Uint8Array(n);
  let cursor = 0;
  // Ready boxes are taken in rank order; on a cycle, take the first unplaced box by rank.
  const ready: number[] = [];
  for (let i = 0; i < n; i += 1) if (!blockers[i]) ready.push(i);
  while (placed.length < n) {
    let next = -1;
    if (ready.length) {
      let best = 0;
      for (let k = 1; k < ready.length; k += 1) if (ready[k]! < ready[best]!) best = k;
      next = ready[best]!; ready[best] = ready[ready.length - 1]!; ready.pop();
    } else {
      while (done[cursor]) cursor += 1;
      next = cursor;
    }
    if (done[next]) continue;
    done[next] = 1; placed.push(byRank[next]!);
    for (const j of after[next]!) if (!done[j] && --blockers[j]! === 0) ready.push(j);
  }
  return placed;
}

/** Faces in back-to-front paint order (see paintOrder): each box gives its darker front face and its top face. */
export function projectBoxFaces(boxes: readonly Box[]): BoxFace[] {
  const order = paintOrder(boxes);
  return order.flatMap(([x, y, z, w, h, d, color]) => {
    const left = x - w / 2, right = x + w / 2, near = z + d / 2, far = z - d / 2;
    const lift = (height: number) => height * MAP2D_VERTICAL_LIFT_RATIO;
    return [
      { left, right, top: near - lift(y + h), bottom: near - lift(y), color: shade(color, FRONT_SHADE), front: true },
      { left, right, top: far - lift(y + h), bottom: near - lift(y + h), color, front: false },
    ];
  });
}

function shade(hex: string, factor: number) {
  const value = Number.parseInt(hex.slice(1, 7), 16);
  const channel = (shift: number) => Math.round(((value >> shift) & 255) * factor);
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}

const faceCache = new Map<string, BoxFace[]>();
/** Cached faces per model and facing; box lists are static, so the key is their identity plus the quarter. */
function facesFor(asset: string, boxes: readonly Box[], quarter: number) {
  const key = `${asset}|${quarter}`;
  let faces = faceCache.get(key);
  if (!faces) faceCache.set(key, faces = projectBoxFaces(turnBoxes(boxes, quarter)));
  return faces;
}

/** Draws the model with its ground centre at (centerX, groundY) on screen, in three passes: a soft ground shadow, a dark
 * silhouette (every face grown by the outline width, so only the outer edge stays dark), then the faces with a light
 * rim on top faces and a crease where a front face meets the top above it. */
/** "ground" paints only the light pool and contact shadow, "body" everything else, "all" both (G3: the ground part is
 * drawn on the ground layer so it never covers a person standing behind the prop). */
export type BoxModelPart = "all" | "body" | "ground";
function paintBoxModel(ctx: CanvasRenderingContext2D, asset: string, boxes: readonly Box[], rotationRad: number, centerX: number, groundY: number, pxPerM: number, flat = false, shadow = true, part: BoxModelPart = "all") {
  const quarter = quarterTurn(rotationRad);
  const faces = facesFor(asset, boxes, quarter);
  // Pixel-art line work: one "art pixel" is 1/32 m (the 32 px tile grid), so outlines and trims scale with the zoom and
  // every edge snaps to that grid, keeping thicknesses even (C1, C5).
  const art = artPixelPx(pxPerM);
  const snap = (value: number) => Math.round(value / art) * art;
  const rects = faces.map((face) => ({
    face,
    x0: centerX + snap(face.left * pxPerM), x1: centerX + snap(face.right * pxPerM),
    y0: groundY + snap(face.top * pxPerM), y1: groundY + snap(face.bottom * pxPerM),
  })).map((r) => ({ ...r, x0: Math.round(r.x0), x1: Math.round(r.x1), y0: Math.round(r.y0), y1: Math.round(r.y1) }))
    .filter(({ x0, x1, y0, y1 }) => x1 - x0 >= 1 && y1 - y0 >= 1);
  if (!rects.length) return;
  const footprint = groundFootprint(turnedBoxes(asset, boxes, quarter));
  ctx.save();
  // Lamps throw a warm pool of light on the floor around them (D4), under everything else they draw.
  const ground = part !== "body", body = part !== "ground";
  if (ground && !flat && shadow && hasLampLight(boxes)) {
    const cx = centerX + footprint.x * pxPerM, cy = groundY + footprint.z * pxPerM, r = LAMP_POOL_RADIUS_M * pxPerM;
    const pool = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    pool.addColorStop(0, "rgba(255, 214, 150, 0.32)");
    pool.addColorStop(1, "rgba(255, 214, 150, 0)");
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rugs and floor tiles lie on the floor: no outline (it makes them float) and no contact shadow.
  if (!flat) {
    // Contact shadow: the footprint itself, pushed down-right (light from the top-left), dark and hard-edged at the base.
    const offset = Math.max(CONTACT_SHADOW_OFFSET_PX, art * 1.5);
    const sx = Math.round(centerX + (footprint.x - footprint.halfW) * pxPerM + offset);
    const sy = Math.round(groundY + (footprint.z - footprint.halfD) * pxPerM + offset);
    const sw = Math.max(2, Math.round(footprint.halfW * 2 * pxPerM)), sh = Math.max(2, Math.round(footprint.halfD * 2 * pxPerM));
    if (shadow && ground) {
      ctx.fillStyle = SHADOW;
      ctx.fillRect(sx, sy, sw, sh);
      ctx.fillStyle = SHADOW_SOFT;
      ctx.fillRect(sx + 1, sy + sh, sw, Math.round(offset));
      ctx.fillRect(sx + sw, sy + 1, Math.round(offset), sh);
    }
    // Outline in each part's own darkest tone (C2), drawn as four edge strips so the corners stay open and the
    // silhouette reads rounded (C4). Inner parts paint over it, so only the outer edge stays dark.
    for (const { face, x0, x1, y0, y1 } of body ? rects : []) {
      ctx.fillStyle = darken(face.color, OUTLINE_DARKEN);
      ctx.fillRect(x0, y0 - art, x1 - x0, art);
      ctx.fillRect(x0, y1, x1 - x0, art);
      ctx.fillRect(x0 - art, y0, art, y1 - y0);
      ctx.fillRect(x1, y0, art, y1 - y0);
    }
  }
  for (const { face, x0, x1, y0, y1 } of body ? rects : []) {
    ctx.fillStyle = face.color;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    const w = x1 - x0, h = y1 - y0;
    if (w < art * 3 || h < art * 2) continue;
    if (face.front) {
      // Three tones per colour (D1): the front face mid, a darker base band where it meets the floor or the part below.
      ctx.fillStyle = darken(face.color, FRONT_BASE_DARKEN);
      ctx.fillRect(x0, y1 - art, w, art);
      ctx.fillStyle = CREASE;
      ctx.fillRect(x0, y0, w, art);
    } else {
      // Top faces are the lit tone, with a soft rim and a short bright highlight at the top-left corner (D2).
      ctx.fillStyle = RIM;
      ctx.fillRect(x0, y0, w, art);
      ctx.fillStyle = HIGHLIGHT;
      ctx.fillRect(x0 + art, y0 + art, Math.min(art * 3, Math.floor(w / 3)), art);
    }
  }
  ctx.restore();
}

// Painting a model is dozens of fillRects and short-lived objects; doing it for every prop every frame stalled walking
// with garbage-collection pauses. Each model is painted once per facing, zoom and flatness into an offscreen canvas and
// then blitted with one drawImage.
const SPRITE_CACHE_LIMIT = 4000;
type Sprite = { canvas: HTMLCanvasElement; originX: number; originY: number; pxPerM: number };
const spriteCache = new Map<string, Sprite>();
const spriteVariants = new Map<string, Map<string, Sprite>>();
const SPRITE_BUILDS_PER_FRAME = 2;
const SPRITE_BUILD_BUDGET_MS = 4;
let spriteFrame: { startedAtMs: number; built: number; pending: boolean } | null = null;

export function beginMap2dSpriteFrame(): void { spriteFrame = { startedAtMs: performance.now(), built: 0, pending: false }; }
export function endMap2dSpriteFrame(): boolean { const pending = spriteFrame?.pending ?? false; spriteFrame = null; return pending; }

/** Reuse nearby zoom levels to avoid repainting many props during a continuous zoom. */
const SPRITE_SCALE_STEPS_PER_DOUBLING = 2;
export function spriteScaleBucket(pxPerM: number): number {
  return 2 ** (Math.round(Math.log2(Math.max(1e-3, pxPerM)) * SPRITE_SCALE_STEPS_PER_DOUBLING) / SPRITE_SCALE_STEPS_PER_DOUBLING);
}
/** Draws a cached sprite painted at `sprite.pxPerM`, scaled to the requested `pxPerM`, with its origin at (x, y). */
function blitSprite(ctx: CanvasRenderingContext2D, sprite: { canvas: HTMLCanvasElement; originX: number; originY: number; pxPerM: number }, pxPerM: number, x: number, y: number) {
  const k = pxPerM / sprite.pxPerM;
  if (Math.abs(k - 1) < 1e-3) { ctx.drawImage(sprite.canvas, x - sprite.originX, y - sprite.originY); return; }
  ctx.drawImage(sprite.canvas, x - sprite.originX * k, y - sprite.originY * k, sprite.canvas.width * k, sprite.canvas.height * k);
}
function cachedSprite(asset: string, boxes: readonly Box[], quarter: number, requestedPxPerM: number, flat: boolean, part: BoxModelPart) {
  const pxPerM = spriteScaleBucket(requestedPxPerM);
  const variant = `${asset}|${quarter}|${flat ? 1 : 0}|${part}`;
  const key = `${variant}|${pxPerM.toFixed(3)}`;
  let sprite = spriteCache.get(key);
  if (sprite) { spriteCache.delete(key); spriteCache.set(key, sprite); return sprite; }
  if (spriteFrame && (spriteFrame.built >= SPRITE_BUILDS_PER_FRAME || (spriteFrame.built > 0 && performance.now() - spriteFrame.startedAtMs >= SPRITE_BUILD_BUDGET_MS))) {
    spriteFrame.pending = true;
    let nearest: Sprite | undefined;
    for (const candidate of spriteVariants.get(variant)?.values() ?? []) {
      if (!nearest || Math.abs(Math.log(candidate.pxPerM / pxPerM)) < Math.abs(Math.log(nearest.pxPerM / pxPerM))) nearest = candidate;
    }
    return nearest;
  }
  if (spriteFrame) spriteFrame.built++;
  const faces = facesFor(asset, boxes, quarter);
  const footprint = groundFootprint(turnedBoxes(asset, boxes, quarter));
  const margin = artPixelPx(pxPerM) * 2 + Math.max(CONTACT_SHADOW_OFFSET_PX, artPixelPx(pxPerM) * 1.5) * 2 + 2
    + (!flat && hasLampLight(boxes) ? LAMP_POOL_RADIUS_M * pxPerM : 0);
  const left = Math.min(...faces.map((f) => f.left), footprint.x - footprint.halfW) * pxPerM;
  const right = Math.max(...faces.map((f) => f.right), footprint.x + footprint.halfW) * pxPerM;
  const top = Math.min(...faces.map((f) => f.top), footprint.z - footprint.halfD) * pxPerM;
  const bottom = Math.max(...faces.map((f) => f.bottom), footprint.z + footprint.halfD) * pxPerM;
  const originX = Math.ceil(-left + margin), originY = Math.ceil(-top + margin);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(right - left + margin * 2));
  canvas.height = Math.max(1, Math.ceil(bottom - top + margin * 2));
  const ctx = canvas.getContext("2d");
  if (ctx) paintBoxModel(ctx, asset, boxes, quarter * Math.PI / 2, originX, originY, pxPerM, flat, true, part);
  // Evict the oldest quarter instead of clearing: a full clear made every frame rebuild every sprite once animated parts
  // pushed the working set past the limit, freezing the 2D map.
  if (spriteCache.size >= SPRITE_CACHE_LIMIT) for (const old of [...spriteCache.keys()].slice(0, SPRITE_CACHE_LIMIT / 4)) {
    spriteCache.delete(old);
    const group = old.slice(0, old.lastIndexOf("|"));
    const variants = spriteVariants.get(group);
    variants?.delete(old);
    if (!variants?.size) spriteVariants.delete(group);
  }
  spriteCache.set(key, sprite = { canvas, originX, originY, pxPerM });
  let variants = spriteVariants.get(variant);
  if (!variants) spriteVariants.set(variant, variants = new Map());
  variants.set(key, sprite);
  return sprite;
}

/** Draws the model with its ground centre at (centerX, groundY) on screen, from the per-model sprite cache. */
export function drawBoxModel(ctx: CanvasRenderingContext2D, asset: string, boxes: readonly Box[], rotationRad: number, centerX: number, groundY: number, pxPerM: number, flat = false, glow = 0, part: BoxModelPart = "all", motion?: { tick: number; phase: number }) {
  if (typeof document === "undefined") { paintBoxModel(ctx, asset, boxes, rotationRad, centerX, groundY, pxPerM, flat, true, part); return; }
  const quarter = quarterTurn(rotationRad);
  const moving = motion && !flat ? animatedBoxParts(asset, boxes) : null;
  if (moving) { drawAnimatedBoxModel(ctx, asset, boxes, moving, quarter, centerX, groundY, pxPerM, part, motion!); return; }
  const sprite = cachedSprite(asset, boxes, quarter, pxPerM, flat, part);
  const x = Math.round(centerX), y = Math.round(groundY);
  if (!sprite) return;
  blitSprite(ctx, sprite, pxPerM, x, y);
  // Cyan light strips pulse (H1): a light overlay on just those faces, strength `glow` (0..1) from the animation clock.
  if (glow <= 0 || part === "ground") return;
  ctx.fillStyle = `rgba(214, 252, 255, ${(GLOW_MAX_ALPHA * glow).toFixed(3)})`;
  for (const face of facesFor(asset, boxes, quarter)) {
    if (!isGlowColor(face.color)) continue;
    ctx.fillRect(x + Math.round(face.left * pxPerM), y + Math.round(face.top * pxPerM), Math.max(1, Math.round((face.right - face.left) * pxPerM)), Math.max(1, Math.round((face.bottom - face.top) * pxPerM)));
  }
}

const BLINK_ALPHA = 0.6;
const STEAM_ALPHA = 0.7;
/** Voxel models with moving parts: the still parts from the cache, then swaying leaves, light overlays and rising steam. */
function drawAnimatedBoxModel(ctx: CanvasRenderingContext2D, asset: string, boxes: readonly Box[], moving: NonNullable<ReturnType<typeof animatedBoxParts>>, quarter: number, centerX: number, groundY: number, pxPerM: number, part: BoxModelPart, motion: { tick: number; phase: number }) {
  const x = Math.round(centerX), y = Math.round(groundY);
  const blit = (key: string, parts: readonly Box[], dx = 0, dy = 0, drawPart: BoxModelPart = part) => {
    if (!parts.length) return;
    const sprite = cachedSprite(key, parts, quarter, pxPerM, false, drawPart);
    if (sprite) blitSprite(ctx, sprite, pxPerM, x + dx, y + dy);
  };
  // The ground pass (shadow, lamp pool) covers the whole model so moving parts still cast it.
  if (part === "ground") { blit(asset, boxes); return; }
  if (part === "all") blit(asset, boxes, 0, 0, "ground");
  blit(`${asset}|still`, moving.still, 0, 0, "body");
  blit(`${asset}|sway`, moving.sway, swayOffsetArtPx(motion.tick, motion.phase) * artPixelPx(pxPerM), 0, "body");
  const overlay = (key: string, parts: readonly Box[], color: string) => {
    ctx.fillStyle = color;
    for (const face of facesFor(key, parts, quarter)) ctx.fillRect(x + Math.round(face.left * pxPerM), y + Math.round(face.top * pxPerM), Math.max(1, Math.round((face.right - face.left) * pxPerM)), Math.max(1, Math.round((face.bottom - face.top) * pxPerM)));
  };
  if (moving.glow.length) overlay(`${asset}|glow`, moving.glow, `rgba(255, 255, 255, ${(GLOW_MAX_ALPHA * 0.6 * glowStrength(motion.tick, motion.phase)).toFixed(3)})`);
  if (moving.blink.length && !blinkOn(motion.tick, motion.phase)) overlay(`${asset}|blink`, moving.blink, `rgba(20, 16, 32, ${BLINK_ALPHA})`);
  if (moving.steam.length) {
    const steam = steamState(motion.tick, motion.phase);
    ctx.save();
    ctx.globalAlpha = STEAM_ALPHA * steam.alpha;
    blit(`${asset}|steam`, moving.steam, 0, -Math.round(steam.riseM * pxPerM), "body");
    ctx.restore();
  }
}

/** A part whose top is at most this far above the seat counts as "around" a seated person (armrests, blanket, footboard). */
const FRONT_PART_MAX_ABOVE_SEAT_M = 0.35;
/** Parts whose top is lower than this above the seat (base, cushion, mattress) lie under the person and never cover them. */
const FRONT_PART_MIN_ABOVE_SEAT_M = 0.2;

/**
 * Front parts of a seat or bed for someone sitting or lying on it (F3): the low boxes nearer the viewer than the
 * person's anchor. The renderer draws the whole prop, then the person, then these, so armrests, a blanket or a
 * footboard sit over the person as Gather's front/back object images do. `seat` is the anchor relative to the prop.
 */
export function seatFrontBoxes(boxes: readonly Box[], rotationRad: number, seat: { x: number; z: number; y: number }): Box[] {
  return turnBoxes(boxes, quarterTurn(rotationRad)).filter(([, y, z, , h, d]) => z + d / 2 > seat.z + 0.05 && y + h > seat.y + FRONT_PART_MIN_ABOVE_SEAT_M && y + h <= seat.y + FRONT_PART_MAX_ABOVE_SEAT_M);
}

/** Paints the front parts over a seated person (no shadow: the whole prop already cast it). */
export function drawSeatFront(ctx: CanvasRenderingContext2D, asset: string, boxes: readonly Box[], rotationRad: number, seat: { x: number; z: number; y: number }, centerX: number, groundY: number, pxPerM: number) {
  const front = seatFrontBoxes(boxes, rotationRad, seat);
  if (front.length) paintBoxModel(ctx, `${asset}|front|${seat.z.toFixed(2)}|${quarterTurn(rotationRad)}`, front, 0, centerX, groundY, pxPerM, false, false);
}

/** Lamp shade colours (warm whites); a model with one throws a light pool of this radius. */
const LAMP_COLORS = new Set(["#fff2c4", "#fff3c4"]);
const LAMP_POOL_RADIUS_M = 1.3;
export const hasLampLight = (boxes: readonly Box[]) => boxes.some((box) => LAMP_COLORS.has(box[6].toLowerCase()));

const GLOW_MAX_ALPHA = 0.55;
const GLOW_COLORS = new Set(["#6fe3ff", "#5fe3ff"]);
const isGlowColor = (color: string) => GLOW_COLORS.has(color.toLowerCase()) || color === darkenFront("#6fe3ff");
function darkenFront(hex: string) { return shade(hex, FRONT_SHADE); }
const glowingAssets = new Map<string, boolean>();
/** True when an asset's box model has cyan light faces to pulse or voxel parts that move (boxModelAnimation2d.ts). */
export function boxModelGlows(asset: string): boolean {
  let glows = glowingAssets.get(asset);
  if (glows === undefined) {
    const boxes = boxModelBoxes(asset);
    glows = Boolean(boxes?.some((box) => GLOW_COLORS.has(box[6].toLowerCase()) || (box[7] ?? 0) > 0));
    glowingAssets.set(asset, glows);
  }
  return glows;
}
/** 0..1 pulse for a prop: a slow sine over the 12-frame prop animation loop, offset per prop so lights do not sync. */
export function glowPulse(tick: number, phase: number) {
  return 0.5 + 0.5 * Math.sin(2 * Math.PI * (tick / 12 + phase));
}

/** Screen pixels per art pixel (1/32 m), at least one. */
export function artPixelPx(pxPerM: number) {
  return Math.max(1, Math.round(pxPerM / ART_PX_PER_M));
}

/** Darkens a "#rrggbb" or "rgb(r, g, b)" colour toward the shade hue. */
export function darken(color: string, factor: number) {
  const rgb = color.startsWith("#")
    ? [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16))
    : (color.match(/\d+/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number);
  const [r, g, b] = rgb as [number, number, number];
  // Pull toward a deep violet instead of grey, so shadows keep the palette's hue (A4).
  return `rgb(${Math.round(r * factor + 28 * (1 - factor) * 0.6)}, ${Math.round(g * factor + 20 * (1 - factor) * 0.6)}, ${Math.round(b * factor + 48 * (1 - factor) * 0.6)})`;
}

const turnedCache = new Map<string, Box[]>();
function turnedBoxes(asset: string, boxes: readonly Box[], quarter: number) {
  const key = `${asset}|${quarter}`;
  let turned = turnedCache.get(key);
  if (!turned) turnedCache.set(key, turned = turnBoxes(boxes, quarter));
  return turned;
}

/** Centre and half size of the boxes' ground footprint, for the shadow. */
export function groundFootprint(boxes: readonly Box[]) {
  const left = Math.min(...boxes.map((b) => b[0] - b[3] / 2)), right = Math.max(...boxes.map((b) => b[0] + b[3] / 2));
  const far = Math.min(...boxes.map((b) => b[2] - b[5] / 2)), near = Math.max(...boxes.map((b) => b[2] + b[5] / 2));
  return { x: (left + right) / 2, z: (far + near) / 2, halfW: (right - left) / 2, halfD: (near - far) / 2 };
}
