import type { PlacesOf, Say, WordKey } from "../words/words";

type PlainKey = { [K in WordKey]: PlacesOf<K> extends [] ? K : never }[WordKey];
/** A text of the table with its places, as data: ["people.walkTo", { name }]. A plain string is a name or a title. Keys without places are one member of this union: one for each key was more than TypeScript can compare. */
export type Said = string | readonly [key: PlainKey] | { [K in Exclude<WordKey, PlainKey>]: readonly [key: K, ...places: PlacesOf<K>] }[Exclude<WordKey, PlainKey>];
export const speak = (say: Say, said: Said): string => typeof said === "string" ? said : (say as (key: WordKey, places?: Readonly<Record<string, string | number>>) => string)(said[0], said[1]);
export const speakAll = (say: Say, all: readonly Said[]): string => all.map((said) => speak(say, said)).join(" · ");
