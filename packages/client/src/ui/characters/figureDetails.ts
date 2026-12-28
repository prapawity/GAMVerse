import { KENNEY_CHARACTER_IDS, type KenneyCharacterId } from "@gammyverse/shared";
import { characterLabel } from "../../assets/characterNames";
import { SIGNATURE_MOVE_NAMES } from "../../assets/signatureMoveNames";
import { boxModelThumbnailUrl } from "../../world/map2d/boxModelThumbnail";
import { sayNow } from "../words/sayNow";
import type { PersonalAvatarModel } from "./PersonalUploads";
import { figureName } from "./figureNames";

export type FigureId = KenneyCharacterId | PersonalAvatarModel["id"];
/** The name of a figure, what is special about it, and its picture. */
export function figureDetails(id: FigureId, own: readonly PersonalAvatarModel[], thumbnail = boxModelThumbnailUrl): { label: string; source: string; preview: string | null } {
  if (id.startsWith("custom-")) return { label: own.find((model) => model.id === id)?.label ?? sayNow("figure.ownFile"), source: sayNow("figure.ownFile"), preview: null };
  const index = (KENNEY_CHARACTER_IDS as readonly string[]).indexOf(id), move = SIGNATURE_MOVE_NAMES[id];
  return { label: figureName(characterLabel(id as KenneyCharacterId, Math.max(0, index))), source: move ? sayNow("figure.move", { move }) : "", preview: thumbnail(id) };
}
