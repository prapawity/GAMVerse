import { boxModelThumbnailUrl } from "../world/map2d/boxModelThumbnail";

/** Portrait card for a preset character, drawn from its voxel model; uploaded models have none. */
export function characterPortraitPreviewUrl(characterId: string): string | null {
  return characterId.startsWith("custom-") ? null : boxModelThumbnailUrl(characterId);
}
