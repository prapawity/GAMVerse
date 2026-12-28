export const HINT_GAP_PX = 8;
type Bounds = Pick<DOMRect, "left" | "right" | "top" | "bottom">;
type Side = "top" | "bottom" | "left" | "right";

export function tooltipPosition(button: Bounds, tip: Pick<DOMRect, "width" | "height">, viewport: Bounds, preferred: Side) {
  const gap = HINT_GAP_PX, { width, height } = tip;
  const x = (button.left + button.right - width) / 2, y = (button.top + button.bottom - height) / 2;
  const positions = {
    top: { x, y: button.top - height - gap }, bottom: { x, y: button.bottom + gap },
    left: { x: button.left - width - gap, y }, right: { x: button.right + gap, y },
  };
  const opposite = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;
  const order: Side[] = [preferred, opposite[preferred], "top", "bottom", "right", "left"];
  const left = viewport.left + gap, right = viewport.right - width - gap;
  const top = viewport.top + gap, bottom = viewport.bottom - height - gap;
  const side = order.find(side => {
    const p = positions[side];
    return side === "top" || side === "bottom" ? p.y >= top && p.y <= bottom : p.x >= left && p.x <= right;
  }) ?? preferred;
  return { left: Math.max(left, Math.min(positions[side].x, right)), top: Math.max(top, Math.min(positions[side].y, bottom)) };
}
