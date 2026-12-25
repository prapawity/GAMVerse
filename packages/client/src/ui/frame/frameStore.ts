import type { FrameState } from "./frameState";

type Plain = Readonly<Record<string, unknown>>;
const isPlain = (value: unknown): value is Plain => typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;

/**
 * The next description, but every part of it that says the same as before is the very same object as before. So whoever watches one part
 * is asked to draw only when this part has changed, however often the whole description is made anew.
 */
export function keepSame<T>(before: unknown, next: T): T {
  if (Object.is(before, next)) return next;
  if (Array.isArray(before) && Array.isArray(next)) {
    const kept = next.map((entry, at) => keepSame(before[at], entry));
    return (before.length === kept.length && kept.every((entry, at) => Object.is(entry, before[at])) ? before : kept) as T;
  }
  if (!isPlain(before) || !isPlain(next)) return next;
  const keys = Object.keys(next), kept: Record<string, unknown> = {};
  let changed = keys.length !== Object.keys(before).length;
  for (const key of keys) {
    kept[key] = keepSame(before[key], next[key]);
    if (!(key in before) || !Object.is(kept[key], before[key])) changed = true;
  }
  return (changed ? kept : before) as T;
}

/** Holds the one description of the office. put() may be called as often as anything moves. */
export class FrameStore {
  private readonly listeners = new Set<() => void>();
  constructor(private state: FrameState) {}
  readonly get = (): FrameState => this.state;
  readonly subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  readonly put = (next: FrameState): void => {
    const kept = keepSame(this.state, next);
    if (kept === this.state) return;
    this.state = kept;
    for (const listener of [...this.listeners]) listener();
  };
  readonly change = (part: Partial<FrameState>): void => this.put({ ...this.state, ...part });
}
