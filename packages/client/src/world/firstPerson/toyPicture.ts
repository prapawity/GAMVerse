import { cellColour, type ArtGrid } from "@gammyverse/shared";
import { boxModelFor, sculptedGrid } from "../../assets/boxModels/boxModels";
import { dot, type Picture } from "./skyPicture";

// Pictures for the toy box. The catalogue shows things from the front, where a sword is a dot; a toy is known by its side.

/** Size of a card's picture, and how much of it the toy fills. */
export const TOY_CARD = { width: 240, height: 88, fill: 0.84 } as const;
const cache = new Map<string, string | null>();

/** Dark line around the toy: some blades are as light as the card. */
const OUTLINE = 0x3a3f4a;

/** A model from the side, lying: the longest way of it goes across. One dot per cube and a line around it, without empty edges. */
export function sidePicture(grid: ArtGrid): Picture {
  const { nx, ny, nz } = grid, fromAbove = nx > ny && nx > 8, height = fromAbove ? nx : ny, data = new Uint8Array(nz * height * 4);
  let left = nz, right = -1, top = height, bottom = -1;
  for (let along = 0; along < nz; along += 1) for (let up = 0; up < height; up += 1) {
    let cell = 0;
    if (fromAbove) for (let y = ny - 1; y >= 0 && !cell; y -= 1) cell = grid.at(up, y, along);
    else for (let x = nx - 1; x >= 0 && !cell; x -= 1) cell = grid.at(x, up, along);
    if (!cell) continue;
    const row = height - 1 - up;
    dot(data, row * nz + along, cellColour(cell));
    left = Math.min(left, along); right = Math.max(right, along); top = Math.min(top, row); bottom = Math.max(bottom, row);
  }
  const width = Math.max(1, right - left + 1) + 2, rows = Math.max(1, bottom - top + 1) + 2, cut = new Uint8Array(width * rows * 4);
  const filled = (x: number, y: number) => { const along = x - 1 + left, row = y - 1 + top; return along >= 0 && along < nz && row >= 0 && row < height && data[(row * nz + along) * 4 + 3]! > 0; };
  for (let y = 0; y < rows; y += 1) for (let x = 0; x < width; x += 1) {
    if (filled(x, y)) { const from = ((y - 1 + top) * nz + x - 1 + left) * 4; cut.set(data.subarray(from, from + 4), (y * width + x) * 4); }
    else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) dot(cut, y * width + x, OUTLINE);
  }
  return { width, height: rows, data: cut };
}

/** Address of the picture of a toy; null without a model. Painted once. */
export function toyPictureUrl(id: string): string | null {
  let url = cache.get(id);
  if (url === undefined) cache.set(id, (url = paintCard(id)));
  return url;
}
function paintCard(id: string): string | null {
  const model = boxModelFor(id);
  if (!model || typeof document === "undefined") return null;
  const picture = sidePicture(sculptedGrid(model)), small = document.createElement("canvas"), card = document.createElement("canvas");
  small.width = picture.width; small.height = picture.height;
  card.width = TOY_CARD.width; card.height = TOY_CARD.height;
  const from = small.getContext("2d"), to = card.getContext("2d");
  if (!from || !to) return null;
  from.putImageData(new ImageData(new Uint8ClampedArray(picture.data), picture.width, picture.height), 0, 0);
  // Whole steps keep every dot the same size.
  const scale = Math.max(1, Math.floor(Math.min((TOY_CARD.width * TOY_CARD.fill) / picture.width, (TOY_CARD.height * TOY_CARD.fill) / picture.height))), width = picture.width * scale, height = picture.height * scale;
  to.imageSmoothingEnabled = false;
  to.drawImage(small, Math.round((TOY_CARD.width - width) / 2), Math.round((TOY_CARD.height - height) / 2), width, height);
  return card.toDataURL();
}
