import type { Language } from "../../settings/personSettings";
import { personSettings } from "../../settings/browserSettings";
import { SERVER_THAI } from "./serverThai";

const PLACE = /\\\{(\w+)\\\}/g, escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A number place takes digits only, so that a sentence about a number is never taken for one about a name. */
const shaped = Object.entries(SERVER_THAI).filter(([english]) => english.includes("{"))
  .map(([english, thai]) => ({ is: new RegExp(`^${escaped(english).replace(PLACE, (_, place: string) => `(?<${place}>${place.startsWith("number") ? "[\\d.,]+" : ".+?"})`)}$`), thai }));
/** Two sentences of the server in one text: each has its own Thai. A full stop inside of a number or a name ends no sentence. */
const SENTENCE_END = /(?<=[.!?]) (?=[A-Z0-9"])/;

function oneSentence(text: string): string | null {
  if (Object.hasOwn(SERVER_THAI, text)) return SERVER_THAI[text]!;
  for (const { is, thai } of shaped) {
    const found = is.exec(text);
    if (found) return thai.replace(/\{(\w+)\}/g, (_, place: string) => found.groups?.[place] ?? "");
  }
  return null;
}

/** What the server said, in the language of the person. Half a translation helps nobody, so a text with an unknown sentence stays as it came. */
export function serverTextIn(language: Language, text: string): string {
  if (language === "en") return text;
  const whole = oneSentence(text);
  if (whole !== null) return whole;
  const parts = text.split(SENTENCE_END).map(oneSentence);
  return parts.length > 1 && parts.every((part) => part !== null) ? parts.join(" ") : text;
}
export const serverText = (text: string): string => serverTextIn(personSettings.shown().language, text);
