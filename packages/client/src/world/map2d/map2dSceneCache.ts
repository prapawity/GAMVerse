import type { RoomLayout, RoomLayoutProp } from "@gammyverse/shared";
import type { DeepObstacle } from "./map2dActorDepth";
import type { Map2dProjection } from "./map2dProjection";
import { map2dPropAnimationTick, propsMoveAt } from "./map2dPropAnimation";
import { inDrawingOrder, sceneItems, touches, type SceneItem, type SeenBox } from "./map2dSceneItems";
import type { DoorProgress, Map2dActorPoint } from "./map2dWallDrawing";
import { areaOf, around, wholePixels, withoutOverlap, type PixelRect } from "./screenRects";
import { markMoving, takeMissing } from "./spriteCanvas";

// The walls and things of a large map are thousands of pictures. They stand still, so they are drawn once into one
// picture without people. A frame shows that picture and draws again only the places where something moves: people,
// their seats, doors, signs. There everything is drawn in its usual order, so a frame looks the same either way.

/** The picture reaches this far past the screen on every side. Walking further moves it and draws the new edge. */
const MARGIN_PX = 192;
/** When more of the screen than this has to be drawn again, all of it is drawn as if there were no picture. */
const MOST_AGAIN = 0.55;
/** While the zoom moves outward, a new picture is this much smaller than the screen needs, so that it lasts for several steps. */
const ZOOM_OUT_AHEAD = 0.7;
/** The picture is enlarged at most this much while the zoom moves inward. */
const MOST_ENLARGED = 2;
/** Keeps whatever lies exactly between two pixels on the same side in every frame. */
const TIE_BREAK = 1e-4;
const NOBODY: readonly Map2dActorPoint[] = [];

/** The same view moved by less than a pixel, so that the map moves in whole pixels of the screen. The own person stays on one pixel. */
export function onWholePixels(p: Map2dProjection): Map2dProjection {
  const scale = p.pxPerM * p.dpr, place = (centerM: number, sizePx: number) => { const half = (sizePx * p.dpr) / 2; return (Math.round(centerM * scale - half) + half + TIE_BREAK) / scale; };
  return { ...p, center: { x: place(p.center.x, p.widthPx), z: place(p.center.z, p.heightPx) } };
}

export type StandingScene = { props: readonly RoomLayoutProp[]; layout: RoomLayout | null; doors: DoorProgress; movingDoors: ReadonlySet<string> };
/** What moves or changes in this frame. `instead`: things that are drawn differently now, by the ones in `items`. */
export type LivingScene = { items: readonly SceneItem[]; instead: ReadonlySet<string>; people: readonly Map2dActorPoint[] };

/** The same static pass, whether drawing a part of the local cache or a batch of the whole office. */
export function drawStanding(ctx: CanvasRenderingContext2D, view: Map2dProjection, items: readonly SceneItem[], doors: DoorProgress): void {
  for (const item of items) item.draw(ctx, view, NOBODY, doors);
}

export class Map2dSceneCache {
  private canvas: HTMLCanvasElement | null = null;
  /** The view that the picture shows, larger than the screen by the margin. */
  private view: Map2dProjection | null = null;
  private props: readonly RoomLayoutProp[] | null = null;
  private layout: RoomLayout | null = null;
  private items: SceneItem[] = [];
  private deepObstacles: readonly DeepObstacle[] = [];
  private boxes = new Float64Array(0);
  private moving: number[] = [];
  private readonly doors = new Map<string, number>();
  private tick = -1;
  private lastScale = 0;
  /** Pictures were missing: the usual way draws and orders them. */
  private waiting = true;

  /** Tells after a frame without this cache whether all pictures were there. */
  drawnWithout(): void { this.waiting = takeMissing(); }
  drop(): void { this.view = null; this.items = []; }
  dispose(): void { this.drop(); if (this.canvas) this.canvas.width = this.canvas.height = 0; this.canvas = null; this.props = null; this.layout = null; }

  /**
   * Brings the picture up to date. False while the whole scene has to be drawn as usual, because pictures are missing.
   * While `zooming`, a picture of another scale is good enough as long as it fills the screen; at rest it is drawn sharp.
   */
  prepare(p: Map2dProjection, scene: StandingScene, zooming = false): boolean {
    const outward = p.pxPerM < this.lastScale;
    this.lastScale = p.pxPerM;
    if (this.waiting) return false;
    const marginPx = Math.ceil(MARGIN_PX * p.dpr) / p.dpr, wide = { ...p, widthPx: p.widthPx + marginPx * 2, heightPx: p.heightPx + marginPx * 2 }, old = this.view;
    takeMissing();
    if (!old || this.props !== scene.props || this.layout !== scene.layout || old.heightAt !== p.heightAt || old.dpr !== p.dpr || old.widthPx !== wide.widthPx || old.heightPx !== wide.heightPx) this.drawAll(wide, scene);
    else if (old.pxPerM !== p.pxPerM && !(zooming && fills(old, p) && p.pxPerM <= old.pxPerM * MOST_ENLARGED)) this.drawAll(zooming && outward ? { ...wide, pxPerM: Math.max(p.minPxPerM ?? 0, p.pxPerM * ZOOM_OUT_AHEAD) } : wide, scene);
    else if (old.pxPerM !== p.pxPerM) { this.closeDoors(scene); this.nextTick(); }
    else {
      const x = this.moved(p.center.x - old.center.x), y = this.moved(p.center.z - old.center.z), most = marginPx * p.dpr;
      if (Math.abs(x) > most || Math.abs(y) > most) this.move(wide, scene, x, y);
      this.closeDoors(scene);
      this.nextTick();
    }
    if (takeMissing()) { this.waiting = true; this.drop(); return false; }
    if (this.moving.length && propsMoveAt(p.pxPerM)) markMoving();
    return true;
  }

  /** Draws the scene of this frame. False, with nothing drawn, when too much of it moves. */
  draw(ctx: CanvasRenderingContext2D, p: Map2dProjection, livingWith: (deepObstacles: readonly DeepObstacle[]) => LivingScene, doors: DoorProgress, movingDoors: ReadonlySet<string>): boolean {
    const { canvas, view } = this;
    if (!canvas || !view) return false;
    const living = livingWith(this.deepObstacles);
    const screen = { left: 0, top: 0, right: Math.round(p.widthPx * p.dpr), bottom: Math.round(p.heightPx * p.dpr) };
    const faint = this.items.filter((item) => item.fades?.(living.people));
    const holes = withoutOverlap(wholePixels([...living.items, ...faint, ...this.items.filter(({ doorId, propId }) => (doorId && movingDoors.has(doorId)) || (propId && living.instead.has(propId)))].map((item) => pixelsOf(p, item.seen())), screen));
    if (areaOf(holes) > areaOf([screen]) * MOST_AGAIN) return false;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (view.pxPerM === p.pxPerM) this.show(ctx, canvas, view, p, around(screen, holes));
    else showScaled(ctx, canvas, view, p, around(screen, holes));
    ctx.restore();
    const now = living.items.map((item) => ({ item, box: item.seen() }));
    for (const hole of holes) {
      const place = metresOf(p, hole), here = this.within(place).filter(({ propId }) => !(propId && living.instead.has(propId)))
        .map((item) => (item.doorId && movingDoors.has(item.doorId) ? { ...item, depth: item.depthNow?.(doors) ?? item.depth } : item));
      for (const { item, box } of now) if (touches(box, place)) here.push(item);
      clipped(ctx, p, hole, () => { for (const item of here.sort(inDrawingOrder)) item.draw(ctx, p, living.people, doors); });
    }
    return true;
  }

  private show(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, view: Map2dProjection, p: Map2dProjection, parts: readonly PixelRect[]): void {
    const left = Math.round(((view.widthPx - p.widthPx) / 2) * p.dpr) + this.moved(p.center.x - view.center.x), top = Math.round(((view.heightPx - p.heightPx) / 2) * p.dpr) + this.moved(p.center.z - view.center.z);
    ctx.imageSmoothingEnabled = false;
    for (const part of parts) {
      const width = part.right - part.left, height = part.bottom - part.top;
      ctx.drawImage(canvas, part.left + left, part.top + top, width, height, part.left, part.top, width, height);
    }
  }

  private moved(metres: number): number { return Math.round(metres * this.view!.pxPerM * this.view!.dpr); }

  private whole(): PixelRect { return { left: 0, top: 0, right: this.canvas!.width, bottom: this.canvas!.height }; }

  private drawAll(wide: Map2dProjection, scene: StandingScene): void {
    const canvas = this.canvas ??= document.createElement("canvas"), width = Math.round(wide.widthPx * wide.dpr), height = Math.round(wide.heightPx * wide.dpr);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    this.props = scene.props; this.layout = scene.layout;
    this.doors.clear();
    for (const [id, progress] of scene.doors) this.doors.set(id, progress);
    this.collect(wide);
    this.tick = map2dPropAnimationTick();
    this.again([this.whole()]);
  }

  /** Moves what is drawn already and draws what comes into view. */
  private move(wide: Map2dProjection, scene: StandingScene, x: number, y: number): void {
    const canvas = this.canvas!, { width, height } = canvas, ctx = canvas.getContext("2d");
    if (!ctx || Math.abs(x) >= width || Math.abs(y) >= height) return this.drawAll(wide, scene);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(canvas, -x, -y);
    ctx.restore();
    this.collect(wide);
    this.again(around(this.whole(), [{ left: Math.max(0, -x), top: Math.max(0, -y), right: Math.min(width, width - x), bottom: Math.min(height, height - y) }]));
  }

  private collect(wide: Map2dProjection): void {
    this.view = wide;
    const { items, deepObstacles } = sceneItems(wide, this.props!, this.layout, this.doors);
    this.items = items.sort(inDrawingOrder);
    this.deepObstacles = deepObstacles;
    this.boxes = new Float64Array(0);
    this.moving = [];
  }

  /** The size of a picture is known once it is painted, so the places are looked up after everything was drawn once. */
  private measure(): void {
    this.boxes = new Float64Array(this.items.length * 4);
    this.items.forEach((item, i) => { const { left, top, right, bottom } = item.seen(); this.boxes.set([left, top, right, bottom], i * 4); });
    this.moving = this.items.flatMap((item, i) => (item.moves?.() ? [i] : []));
  }
  private within({ left, top, right, bottom }: SeenBox): SceneItem[] {
    const { boxes, items } = this, found: SceneItem[] = [];
    for (let i = 0, at = 0; i < items.length; i += 1, at += 4) if (boxes[at]! < right && boxes[at + 2]! > left && boxes[at + 1]! < bottom && boxes[at + 3]! > top) found.push(items[i]!);
    return found;
  }

  /** Draws these parts of the picture again. They must not overlap. */
  private again(parts: readonly PixelRect[]): void {
    const ctx = this.canvas!.getContext("2d"), view = this.view!;
    if (!ctx) return;
    const all = !this.boxes.length && parts.length === 1 && areaOf(parts) === areaOf([this.whole()]);
    if (!this.boxes.length && !all) this.measure();
    for (const part of parts) {
      const items = all ? this.items : this.within(metresOf(view, part));
      clipped(ctx, view, part, () => { ctx.clearRect(0, 0, view.widthPx, view.heightPx); drawStanding(ctx, view, items, this.doors); });
    }
    if (all) this.measure();
  }

  /** Doors that came to rest in another position than the picture shows. Moving ones are drawn in each frame. */
  private closeDoors({ doors, movingDoors }: StandingScene): void {
    const changed = new Set<string>();
    for (const [id, progress] of doors) if (!movingDoors.has(id) && this.doors.get(id) !== progress) { this.doors.set(id, progress); changed.add(id); }
    if (!changed.size) return;
    const places = this.items.filter(({ doorId }) => doorId && changed.has(doorId));
    for (const item of places) item.depth = item.depthNow?.(this.doors) ?? item.depth;
    if (!places.length) return;
    this.items.sort(inDrawingOrder);
    this.measure();
    this.repaint(places);
  }

  private nextTick(): void {
    const tick = map2dPropAnimationTick();
    if (tick === this.tick) return;
    this.tick = tick;
    if (propsMoveAt(this.view!.pxPerM)) this.repaint(this.moving.map((i) => this.items[i]!));
  }

  private repaint(items: readonly SceneItem[]): void {
    const whole = this.whole(), parts = withoutOverlap(wholePixels(items.map((item) => pixelsOf(this.view!, item.seen())), whole));
    if (parts.length) this.again(areaOf(parts) > areaOf([whole]) * MOST_AGAIN ? [whole] : parts);
  }
}

/** Whether the picture of `view` reaches past every side of the screen. */
function fills(view: Map2dProjection, p: Map2dProjection): boolean {
  const reaches = (viewPx: number, screenPx: number, movedM: number) => viewPx / 2 / view.pxPerM >= screenPx / 2 / p.pxPerM + Math.abs(movedM);
  return reaches(view.widthPx, p.widthPx, p.center.x - view.center.x) && reaches(view.heightPx, p.heightPx, p.center.z - view.center.z);
}
/** Drawn in one go inside of the parts: one by one they would show seams. */
function showScaled(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, view: Map2dProjection, p: Map2dProjection, parts: readonly PixelRect[]): void {
  const at = pixelsOf(p, metresOf(view, { left: 0, top: 0, right: canvas.width, bottom: canvas.height }));
  ctx.beginPath();
  for (const { left, top, right, bottom } of parts) ctx.rect(left, top, right - left, bottom - top);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height, at.left, at.top, at.right - at.left, at.bottom - at.top);
}
function pixelsOf(p: Map2dProjection, { left, top, right, bottom }: SeenBox): PixelRect {
  const x = (metres: number) => (p.widthPx / 2 + (metres - p.center.x) * p.pxPerM) * p.dpr, y = (metres: number) => (p.heightPx / 2 + (metres - p.center.z) * p.pxPerM) * p.dpr;
  return { left: x(left), top: y(top), right: x(right), bottom: y(bottom) };
}
function metresOf(p: Map2dProjection, { left, top, right, bottom }: PixelRect): SeenBox {
  const x = (pixels: number) => p.center.x + (pixels / p.dpr - p.widthPx / 2) / p.pxPerM, z = (pixels: number) => p.center.z + (pixels / p.dpr - p.heightPx / 2) / p.pxPerM;
  return { left: x(left), top: z(top), right: x(right), bottom: z(bottom) };
}
function clipped(ctx: CanvasRenderingContext2D, { dpr }: Map2dProjection, { left, top, right, bottom }: PixelRect, draw: () => void): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath();
  ctx.rect(left, top, right - left, bottom - top);
  ctx.clip();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
  ctx.restore();
}
