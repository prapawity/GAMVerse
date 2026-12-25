import { sayNow } from "./sayNow";
import type { PlainKey, PlacesOf, WordKey } from "./words";

type Placed = { [K in Exclude<WordKey, PlainKey>]: readonly [key: K, ...places: PlacesOf<K>] }[Exclude<WordKey, PlainKey>];

/**
 * Sentences under short names, for modules that throw or return a text: WORDS.notSaved. Each one is made when it is read, so it is
 * in the language of that moment and not in the one of the first load.
 */
export function wordsNow<const T extends Readonly<Record<string, PlainKey | Placed>>>(keys: T): { readonly [K in keyof T]: string } {
  const say = sayNow as (key: WordKey, places?: Readonly<Record<string, string | number>>) => string, made = {} as { [K in keyof T]: string };
  for (const [name, said] of Object.entries(keys) as [keyof T, PlainKey | Placed][]) {
    Object.defineProperty(made, name, { enumerable: true, get: () => typeof said === "string" ? say(said) : say(said[0], said[1]) });
  }
  return made;
}
