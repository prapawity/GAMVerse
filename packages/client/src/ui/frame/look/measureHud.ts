import { hudUsage, overlaps } from "../hudBudget";

/** The preview exposes actual browser rectangles, including the sprite as well as its name. */
export function measureHud() {
  const boxes = (selector: string) => [...document.querySelectorAll(selector)]
    .filter(element => element.checkVisibility({ visibilityProperty: true }))
    .map(element => element.getBoundingClientRect()).filter(rect => rect.width && rect.height);
  const covers = boxes(".f-top, .k-rail, .f-bar, [data-covers-map], .f-low > .k-confirmation");
  const viewport = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  const figure = boxes("[data-body=me], [data-figure=me]");
  const clearFigure = figure.length === 2 && figure.every(rect =>
    rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight &&
    covers.every(cover => !overlaps(rect, cover)));
  return { ...hudUsage(viewport, covers), clearFigure };
}
