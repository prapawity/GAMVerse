import { KENNEY_CHARACTER_IDS, type KenneyCharacterId } from "@gammyverse/shared";
import { characterLabel } from "../../assets/characterAssets";
import { heroFor } from "../../assets/heroAvatars";
import { boxModelThumbnailUrl } from "../../world/map2d/boxModelThumbnail";
import { sayNow } from "../words/sayNow";
import type { PersonalAvatarModel } from "./FigureDialog";
import { figureName } from "./figureNames";

export type FigureId = KenneyCharacterId | PersonalAvatarModel["id"];
/** The name of a figure, what is special about it, and its picture. */
export function figureDetails(id: FigureId, own: readonly PersonalAvatarModel[]): { label: string; source: string; preview: string | null } {
  if (id.startsWith("custom-")) return { label: own.find((model) => model.id === id)?.label ?? sayNow("figure.ownFile"), source: sayNow("figure.ownFile"), preview: null };
  const index = (KENNEY_CHARACTER_IDS as readonly string[]).indexOf(id), hero = heroFor(id);
  return { label: figureName(characterLabel(id as KenneyCharacterId, Math.max(0, index))), source: hero ? sayNow("figure.move", { move: hero.move }) : "", preview: boxModelThumbnailUrl(id) };
}
