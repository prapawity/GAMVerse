import { artHead } from "../world/map2d/artSprites";

const HEAD_PX = 192;
const heads = new Map<string, string | null>();

/** Head and shoulders of a ready-made figure, painted once from its model; uploaded figures have none. */
export function characterFaceUrl(characterId: string): string | null {
  let url = heads.get(characterId);
  if (url === undefined) heads.set(characterId, url = characterId.startsWith("custom-") ? null : artHead(characterId, HEAD_PX));
  return url;
}
