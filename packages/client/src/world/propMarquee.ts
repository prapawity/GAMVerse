/** Shift-drag on empty map in the props editor draws a box; every prop whose centre falls inside is selected. */

/** Smaller drags than this are treated as a click on empty map, not a box. */
export const MARQUEE_MIN_DRAG_PX = 6;

export type ScreenBox = { left: number; top: number; right: number; bottom: number };
type ScreenPoint = { x: number; y: number };

export function screenBox(a: ScreenPoint, b: ScreenPoint): ScreenBox {
  return { left: Math.min(a.x, b.x), top: Math.min(a.y, b.y), right: Math.max(a.x, b.x), bottom: Math.max(a.y, b.y) };
}

export function isMarqueeDrag(box: ScreenBox): boolean {
  return box.right - box.left >= MARQUEE_MIN_DRAG_PX || box.bottom - box.top >= MARQUEE_MIN_DRAG_PX;
}

/** Ids of props whose projected centre lies inside the box. `toScreen` returns null for points behind the camera. */
export function propsInScreenBox<T extends { id: string }>(props: readonly T[], box: ScreenBox, toScreen: (prop: T) => ScreenPoint | null): string[] {
  const ids: string[] = [];
  for (const prop of props) {
    const point = toScreen(prop);
    if (point && point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom) ids.push(prop.id);
  }
  return ids;
}

/** The dashed box drawn over the canvas while dragging (client coordinates). */
export class PropMarquee {
  private readonly element: HTMLDivElement;
  private drag: { pointerId: number; start: ScreenPoint; end: ScreenPoint } | null = null;
  constructor(private readonly host: HTMLElement) {
    this.element = document.createElement("div");
    this.element.className = "prop-marquee";
    this.element.setAttribute("aria-hidden", "true");
    Object.assign(this.element.style, { position: "absolute", display: "none", pointerEvents: "none", zIndex: "5",
      border: "1.5px dashed #d6418f", background: "rgba(214, 65, 143, 0.12)", borderRadius: "4px" });
    host.appendChild(this.element);
  }
  get active(): boolean { return this.drag !== null; }
  owns(pointerId: number): boolean { return this.drag?.pointerId === pointerId; }
  begin(pointerId: number, clientX: number, clientY: number): void {
    this.drag = { pointerId, start: { x: clientX, y: clientY }, end: { x: clientX, y: clientY } };
  }
  move(clientX: number, clientY: number): void {
    if (!this.drag) return;
    this.drag.end = { x: clientX, y: clientY };
    const box = screenBox(this.drag.start, this.drag.end);
    const origin = this.host.getBoundingClientRect();
    Object.assign(this.element.style, { display: isMarqueeDrag(box) ? "block" : "none",
      left: `${box.left - origin.left}px`, top: `${box.top - origin.top}px`, width: `${box.right - box.left}px`, height: `${box.bottom - box.top}px` });
  }
  /** Ends the drag; returns the box in client coordinates, or null when it was only a click. */
  end(): ScreenBox | null {
    const drag = this.drag;
    this.drag = null;
    this.element.style.display = "none";
    if (!drag) return null;
    const box = screenBox(drag.start, drag.end);
    return isMarqueeDrag(box) ? box : null;
  }
  dispose(): void { this.element.remove(); }
}
