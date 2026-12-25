import { useMemo } from "react";
import { useShownSettings } from "../../settings/browserSettings";
import type { Language } from "../../settings/personSettings";

const LOCALE: Readonly<Record<Language, string>> = { th: "th-TH-u-nu-latn", en: "en-GB" };
/** A day, or a day with its time, in the language of the person. */
export function dayWriter(language: Language) {
  const day = new Intl.DateTimeFormat(LOCALE[language], { dateStyle: "long" }), time = new Intl.DateTimeFormat(LOCALE[language], { dateStyle: "medium", timeStyle: "short" });
  return { day: (at: string | number) => day.format(new Date(at)), time: (at: string | number) => time.format(new Date(at)) };
}
export function useDayWriter() {
  const { language } = useShownSettings();
  return useMemo(() => dayWriter(language), [language]);
}
