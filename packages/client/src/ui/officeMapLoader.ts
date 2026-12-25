import { OFFICE_MAP_PATH, isMapRevision } from "@gammyverse/shared";
import { readOfficeMapMessage } from "./officeMapUpdates";

/** A slow line of 300 kbit/s needs about 3 s for the packed map. */
export const MAP_LOAD_LIMIT_MS = 30_000;
export const MAP_RETRY_FIRST_MS = 1_000;
export const MAP_RETRY_LONGEST_MS = 15_000;
/** After this many failures the map is also asked for over the office line. */
export const MAP_TRIES_BEFORE_LINE_COUNT = 2;

interface Dependencies {
  load(signal: AbortSignal): Promise<unknown>;
  /** The number of the map this page has, if any. */
  known(): number | undefined;
  apply(map: unknown): void;
  askOverLine(): void;
}

export const loadOfficeMap = (endpoint: string, officeId: string) => async (signal: AbortSignal): Promise<unknown> => {
  const response = await fetch(`${endpoint}${OFFICE_MAP_PATH}/${encodeURIComponent(officeId)}`, { credentials: "include", signal });
  if (!response.ok) throw new Error(`The office map did not load (${response.status}).`);
  return response.json() as Promise<unknown>;
};

/** Loads the map the room announced. One download at a time, and it goes on until this page has that map. */
export class OfficeMapLoader {
  private wanted: number | undefined;
  private failures = 0;
  private loading: AbortController | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private stopped = false;

  constructor(private readonly dependencies: Dependencies) {}

  /** The room told a number. Anything else is an odd message and is left alone. */
  announced(payload: unknown) {
    if (!isMapRevision(payload) || this.stopped) return;
    this.wanted = payload.revision;
    if (!this.loading) this.next();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.loading?.abort();
  }

  private next() {
    clearTimeout(this.timer);
    if (!this.stopped && this.wanted !== undefined && this.wanted !== this.dependencies.known()) void this.run();
  }

  private async run() {
    const loading = this.loading = new AbortController(), limit = setTimeout(() => loading.abort(), MAP_LOAD_LIMIT_MS);
    let good = false;
    try {
      const map = await this.dependencies.load(loading.signal), read = readOfficeMapMessage(map);
      if (this.stopped) return;
      const known = this.dependencies.known();
      if (read?.revision !== undefined) {
        // Small changes of the furniture may have come over the line meanwhile.
        if (known === undefined || read.revision > known) this.dependencies.apply(map);
        good = this.wanted === undefined || read.revision >= this.wanted;
        if (good) this.wanted = undefined;
      }
    } catch { /* Tried again below. */ } finally { clearTimeout(limit); this.loading = undefined; }
    if (this.stopped) return;
    if (good) { this.failures = 0; this.next(); return; }
    this.failures += 1;
    if (this.failures === MAP_TRIES_BEFORE_LINE_COUNT) this.dependencies.askOverLine();
    this.timer = setTimeout(() => this.next(), Math.min(MAP_RETRY_LONGEST_MS, MAP_RETRY_FIRST_MS * 2 ** (this.failures - 1)));
  }
}
