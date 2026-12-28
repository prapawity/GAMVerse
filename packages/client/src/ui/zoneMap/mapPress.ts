import type { Position } from "@gammyverse/shared";

type Matrix = Pick<DOMMatrixReadOnly, "a" | "b" | "c" | "d" | "e" | "f">;

/** The place in the office below a point of the screen. `matrix` leads from the metres of the map to the screen, turned maps included. */
export function placeBelow({ a, b, c, d, e, f }: Matrix, clientX: number, clientY: number): Position | null {
  const size = a * d - b * c, right = clientX - e, down = clientY - f;
  if (!Number.isFinite(size) || size === 0) return null;
  return { x: (d * right - c * down) / size, z: (a * down - b * right) / size };
}

/** Where somebody pressed on a drawn map. `ground` is the part that is drawn in metres. Enter and Space press no place. */
export function pressedPlace(ground: SVGGraphicsElement | null, press: { readonly detail: number; readonly clientX: number; readonly clientY: number }): Position | null {
  const matrix = press.detail > 0 ? ground?.getScreenCTM() : null;
  return matrix ? placeBelow(matrix, press.clientX, press.clientY) : null;
}
