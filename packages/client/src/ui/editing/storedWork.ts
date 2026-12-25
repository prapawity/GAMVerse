import { readRoomLayout, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";

/** The browser keeps a copy of unsaved work this long after the last change, so that a crash costs seconds and not the evening. */
export const STORE_DELAY_MS = 800;

export type EditorKind = "map" | "props";
export type StoredWork<T> = { base: T; draft: T; version: number; at: string };
type Place = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const browserPlace = (): Place | null => { try { return window.localStorage; } catch { return null; } };
const readers: { map: (value: unknown) => RoomLayout; props: (value: unknown) => RoomLayoutProp[] } = {
  map: (value) => readRoomLayout({ layout: value }),
  props: (value) => readRoomLayout({ layout: { props: value } }).props,
};

/** Unsaved work of one person in one office. It goes only when the work is saved or the person says so. */
export function storedWork<Kind extends EditorKind>(kind: Kind, officeId: string, username: string, place: Place | null = browserPlace()) {
  type Work = StoredWork<ReturnType<(typeof readers)[Kind]>>;
  const key = `gammyverse.unsaved.${kind}.${officeId}.${username}`;
  return {
    read(): Work | null {
      try {
        const value = JSON.parse(place?.getItem(key) ?? "null") as { base: unknown; draft: unknown; version: unknown; at: unknown } | null;
        if (!value?.base || !value.draft || !Number.isInteger(value.version) || typeof value.at !== "string" || Number.isNaN(Date.parse(value.at))) return null;
        return { base: readers[kind](value.base), draft: readers[kind](value.draft), version: value.version, at: value.at } as Work;
      } catch { return null; }
    },
    /** False when the browser has no room for it. The question before leaving still stands then. */
    write(work: Omit<Work, "at">, now = new Date()): boolean {
      try { if (!place) return false; place.setItem(key, JSON.stringify({ ...work, at: now.toISOString() })); return true; } catch { return false; }
    },
    clear() { try { place?.removeItem(key); } catch { /* Private browsing. */ } },
  };
}
