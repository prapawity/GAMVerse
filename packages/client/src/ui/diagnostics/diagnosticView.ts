import type { DiagnosticItem, DiagnosticMetrics, SERVER_DIAGNOSTIC_CODES } from "@gammyverse/shared";
import type { PlainKey, Say } from "../words/words";

export const EVENTS_PER_PAGE = 10;
type ServerCode = typeof SERVER_DIAGNOSTIC_CODES[number];
export const DIAGNOSTIC_SOURCES = { api: "diag.api", realtime: "diag.realtime", browser: "diag.browser" } as const;
export const DIAGNOSTIC_EVENTS = {
  cpu_peak: "diag.cpu", event_loop_stall: "diag.delay", server_error: "diag.error",
} as const satisfies Record<ServerCode, PlainKey>;

export function diagnosticEvent(say: Say, code: DiagnosticItem["code"]): string {
  return Object.hasOwn(DIAGNOSTIC_EVENTS, code) ? say(DIAGNOSTIC_EVENTS[code as ServerCode]) : code;
}

export function measurements(say: Say, metrics: DiagnosticMetrics): string[] {
  const lines: string[] = [];
  for (const [key, label] of [
    ["cpuPercent", "diag.measureCpu"], ["durationMs", "diag.duration"], ["count", "diag.count"], ["closeCode", "diag.closeCode"],
  ] as const) {
    const value = metrics[key];
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    // A connection close code is an identifier. A thousands separator would change its meaning.
    lines.push(say(label, { value: key === "closeCode" ? String(value) : Math.round(value * 100) / 100 }));
  }
  return lines.length ? lines : [say("diag.noMetrics")];
}

export interface DiagnosticFilters { source: string; event: string; office: string }

/** The server cursor fetches a batch. Search is deliberately limited to the ten events on the current page. */
export function diagnosticPage(items: readonly DiagnosticItem[], firstPage: number, index: number, filters: DiagnosticFilters, sharedOffice: string) {
  const pages = Math.ceil(items.length / EVENTS_PER_PAGE);
  const current = items.slice(index * EVENTS_PER_PAGE, (index + 1) * EVENTS_PER_PAGE);
  const query = filters.office.trim().toLowerCase();
  const visible = current.filter(item =>
    (!filters.source || filters.source === item.source)
    && (!filters.event || filters.event === item.code)
    && (!query || (item.officeId ?? sharedOffice).toLowerCase().includes(query)));
  return { visible, count: current.length, pages, firstPage, page: firstPage + index };
}
