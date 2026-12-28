export const CATALOG_INITIAL_ITEMS = 6;
export const CATALOG_MAX_ITEMS = 24;
export const CATALOG_TILE_HEIGHT_PX = 148;
export const CATALOG_GAP_PX = 8;

/** Bound mounted previews independently of the total catalog size. */
export function catalogPage(count: number, capacity: number, requested: number) {
  const size = Math.max(1, Math.min(CATALOG_MAX_ITEMS, Math.floor(capacity)));
  const pages = Math.max(1, Math.ceil(count / size));
  const page = Math.min(pages - 1, Math.max(0, Math.floor(requested)));
  return { page, pages, from: page * size, to: Math.min(count, (page + 1) * size) };
}
