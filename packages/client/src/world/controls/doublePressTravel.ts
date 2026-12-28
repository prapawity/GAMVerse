const DOUBLE_PRESS_MS = 500;
const MOUSE_SLOP_PX = 8;
const TOUCH_SLOP_PX = 20;

type Press = Pick<PointerEvent, "clientX" | "clientY" | "pointerType"> & Partial<Pick<PointerEvent, "timeStamp">>;

/** Each map owns one pair. Never retain the DOM event or start a timer. */
export function doublePressTravel() {
  let first: (Press & { at: number }) | undefined;
  return {
    reset() { first = undefined; },
    accept({ clientX, clientY, pointerType, timeStamp }: Press, at = timeStamp ?? performance.now()) {
      const before = first;
      first = undefined;
      if (before && pointerType === before.pointerType && at >= before.at && at - before.at <= DOUBLE_PRESS_MS &&
        Math.hypot(clientX - before.clientX, clientY - before.clientY) <= (pointerType === "touch" ? TOUCH_SLOP_PX : MOUSE_SLOP_PX)) return true;
      first = { clientX, clientY, pointerType, at };
      return false;
    },
  };
}
