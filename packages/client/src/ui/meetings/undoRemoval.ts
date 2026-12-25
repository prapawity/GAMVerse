import { useEffect, useRef, useState } from "react";

/** A removed thing and where it stood, so that Undo puts it back into its place. */
export type Removed<T> = { item: T; index: number };

export function takeOut<T extends { id: string }>(items: readonly T[], id: string): { items: T[]; removed: Removed<T> | null } {
  const index = items.findIndex((item) => item.id === id);
  return index < 0 ? { items: [...items], removed: null } : { items: items.filter((item) => item.id !== id), removed: { item: items[index]!, index } };
}

export function putBack<T extends { id: string }>(items: readonly T[], { item, index }: Removed<T>): T[] {
  return items.some((other) => other.id === item.id) ? [...items] : [...items.slice(0, index), item, ...items.slice(index)];
}

/** Undo for what was removed last. Several removals can be taken back one after the other; with `lifetimeMs` the offer ends by itself. */
export function useRemovals<T>(lifetimeMs?: number) {
  const [removals, setRemovals] = useState<Removed<T>[]>([]);
  const timerRef = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);
  return {
    latest: removals.at(-1) ?? null,
    offer(removed: Removed<T>) {
      setRemovals((current) => [...current, removed]);
      window.clearTimeout(timerRef.current);
      if (lifetimeMs !== undefined) timerRef.current = window.setTimeout(() => setRemovals([]), lifetimeMs);
    },
    /** The latest one is dealt with. */
    settle() { setRemovals((current) => current.slice(0, -1)); },
    clear() { setRemovals([]); },
  };
}
