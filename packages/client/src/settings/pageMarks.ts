import type { ShownSettings } from "./personSettings";

/** What the styles read from <html>. data-app-theme belongs to the screens that still wear the older look. */
export interface PageMarks { readonly lang: string; readonly data: Readonly<Record<"text" | "theme" | "calm" | "appTheme", string>> }

export function pageMarks(shown: ShownSettings): PageMarks {
  return {
    lang: shown.language,
    data: { text: String(shown.letters), theme: shown.light, calm: shown.calm ? "on" : "off", appTheme: shown.light === "evening" ? "dark" : "light" },
  };
}

export function putPageMarks(page: { lang: string; dataset: Record<string, string | undefined> }, marks: PageMarks): void {
  page.lang = marks.lang;
  Object.assign(page.dataset, marks.data);
}
