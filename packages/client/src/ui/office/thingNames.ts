import { artModelDef, type RoomPropDefinition } from "@gammyverse/shared";
import type { Language } from "../../settings/personSettings";
import { personSettings } from "../../settings/browserSettings";
import { OLDER_THING_NAMES } from "./olderThingNames";

type Named = Pick<RoomPropDefinition, "asset" | "label">;
const withoutColour = (label: string) => label.replace(/, [^,]+$/, "");

/**
 * The name of a thing in the language of the person. The object library knows both languages; older things have a list. What neither
 * knows keeps its English name, so nothing is ever without one. colour: also say which of its colours it has.
 */
export function thingName({ asset, label }: Named, language: Language, colour = true): string {
  if (language === "th") {
    if (asset === "activity-race") return "แข่งวิ่ง";
    if (asset === "activity-chess") return "โต๊ะหมากรุก 3D";
    if (asset === "activity-basketball") return "สนามบาส 3 ต่อ 3";
    if (asset === "activity-kart") return "สนามโกคาร์ท";
    if (asset === "activity-tennis") return "สนามเทนนิส";
    if (asset === "activity-badminton") return "สนามแบดมินตัน";
    if (asset === "activity-pingpong") return "โต๊ะปิงปอง";
    if (asset === "activity-golf") return "สนามมินิกอล์ฟ";
    if (asset === "activity-football") return "สนามฟุตบอล 3 ต่อ 3";
  }
  const art = artModelDef(asset);
  if (art) return art.finish && colour ? `${art.name[language]}${language === "th" ? " " : ", "}${art.finish.name[language]}` : art.name[language];
  if (language === "th") return OLDER_THING_NAMES[label] ?? OLDER_THING_NAMES[withoutColour(label)] ?? label;
  return colour ? label : withoutColour(label);
}
export const setName = (label: string, language: Language): string => language === "th" ? OLDER_THING_NAMES[label] ?? label : label;

/** Outside of React, in the language of this moment. */
export const thingNameNow = (item: Named): string => thingName(item, personSettings.shown().language);
export const setNameNow = (label: string): string => setName(label, personSettings.shown().language);

/** What somebody may type to find a thing: its name in both languages, and the words that the library adds. */
export const searchWords = (item: Named): string => [item.label, item.asset, thingName(item, "th"), ...artModelDef(item.asset)?.search ?? []].join(" ").toLowerCase();
