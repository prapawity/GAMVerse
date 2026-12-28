import { isCreatureMount } from "@gammyverse/shared";
import { figureThumbnail } from "./figureThumbnail";
import { artThumbnail } from "./artSprites";

/** Card image size; whole art pixels are enlarged to fill most of it. */
const THUMBNAIL_PX = 128;
const FILL_RATIO = 0.92;
const cache = new Map<string, string | null>();

/**
 * A catalog card image of the model that the 2D map and the 3D world draw, so a card looks like the prop it places.
 * Null when the asset has no model. Painted once per asset, without WebGL.
 */
export function boxModelThumbnailUrl(asset: string): string | null {
  if (isCreatureMount(asset) || asset.startsWith("pet-")) return figureThumbnail(asset);
  let url = cache.get(asset);
  if (url === undefined) cache.set(asset, url = artThumbnail(asset, THUMBNAIL_PX, FILL_RATIO));
  return url;
}
