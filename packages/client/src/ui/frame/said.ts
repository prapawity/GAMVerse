import type { PlacesOf, Say, WordKey } from "../words/words";

/** A text of the table with its places, as data: ["people.walkTo", { name }]. A plain string is a name or a title. */
export type Said = string | { [K in WordKey]: readonly [key: K, ...places: PlacesOf<K>] }[WordKey];
export const speak = (say: Say, said: Said): string => typeof said === "string" ? said : (say as (key: WordKey, places?: Readonly<Record<string, string | number>>) => string)(said[0], said[1]);
export const speakAll = (say: Say, all: readonly Said[]): string => all.map((said) => speak(say, said)).join(" · ");
