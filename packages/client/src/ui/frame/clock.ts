import type { Language } from "../../settings/personSettings";

/** Times and days as people here write them. All in the time zone of the computer. */
export const MINUTE_MS = 60_000, HOUR_MS = 60 * MINUTE_MS;
const two = (value: number) => String(value).padStart(2, "0");
export const clock = (atMs: number): string => { const at = new Date(atMs); return `${two(at.getHours())}:${two(at.getMinutes())}`; };
/** Whole minutes; the running minute counts as none. */
export const minutesUntil = (atMs: number, nowMs: number): number => Math.ceil((atMs - nowMs) / MINUTE_MS);
export const startOfDay = (atMs: number): number => new Date(atMs).setHours(0, 0, 0, 0);
export const nextDay = (dayMs: number, by = 1): number => { const day = new Date(startOfDay(dayMs)); return day.setDate(day.getDate() + by); };
export const isSameDay = (a: number, b: number): boolean => startOfDay(a) === startOfDay(b);
export const daysBetween = (fromMs: number, toMs: number): number => Math.round((startOfDay(toMs) - startOfDay(fromMs)) / (24 * HOUR_MS));

const LOCALES: Readonly<Record<Language, string>> = { th: "th-TH-u-nu-latn", en: "en-GB" };
/** "ศุกร์ 25 ธ.ค." and "Fri 25 Dec". Thai weekdays are written without the word "day", as on a calendar. */
export function dayWords(atMs: number, language: Language, look: "full" | "short" = "full"): string {
  const say = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALES[language], options).format(atMs);
  const weekday = language === "th" ? say({ weekday: "long" }).replace(/^วัน/, "") : say({ weekday: "short" }), day = say({ day: "numeric" });
  return look === "short" ? `${weekday} ${day}` : `${weekday} ${day} ${say({ month: "short" })}`;
}
