import type { Language } from "../../settings/personSettings";
import { WORDS } from "./table";

/** English says one thing and many things differently, Thai does not. The place {count} decides. */
export interface Counted { readonly one: string; readonly other: string }
/** One text in both languages. {name} is a place for a name or a number; both languages have the same places. */
export interface Words { readonly th: string; readonly en: string | Counted }

export type WordKey = keyof typeof WORDS;
type PlaceIn<S> = S extends `${string}{${infer Place}}${infer Rest}` ? Place | PlaceIn<Rest> : never;
type Places<W extends Words> = PlaceIn<W["th"]> | (W["en"] extends string ? PlaceIn<W["en"]> : W["en"] extends Counted ? PlaceIn<W["en"]["other"]> : never);
/** What must be given with a key: nothing, or every place of its text. */
export type PlacesOf<K extends WordKey> = [Places<(typeof WORDS)[K]>] extends [never] ? [] : [places: Readonly<Record<Places<(typeof WORDS)[K]>, string | number>>];
export type Say = <K extends WordKey>(key: K, ...places: PlacesOf<K>) => string;

const NUMBERS: Readonly<Record<Language, Intl.NumberFormat>> = { th: new Intl.NumberFormat("th-TH-u-nu-latn"), en: new Intl.NumberFormat("en-GB") };
const MANY = new Intl.PluralRules("en");
const NO_BREAK_SPACE = "\u00a0";

export function wordsIn(language: Language, words: Words, places: Readonly<Record<string, string | number>> = {}): string {
  const text = language === "th" ? words.th : typeof words.en === "string" ? words.en : MANY.select(Number(places.count)) === "one" ? words.en.one : words.en.other;
  // The repeating mark of Thai must not begin a line.
  return text.replaceAll(" ๆ", `${NO_BREAK_SPACE}ๆ`).replace(/\{(\w+)\}/g, (_, place: string) => {
    const value = places[place];
    return typeof value === "number" ? NUMBERS[language].format(value) : value ?? "";
  });
}

const sayIn = (language: Language): Say => (key, ...places) => wordsIn(language, WORDS[key], places[0]);
/** One function per language, always the same one, so that parts do not draw again for nothing. */
const SAY: Readonly<Record<Language, Say>> = { th: sayIn("th"), en: sayIn("en") };
export const sayer = (language: Language): Say => SAY[language];
