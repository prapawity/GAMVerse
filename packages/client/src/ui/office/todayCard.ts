type Place = Pick<Storage, "getItem" | "setItem">;
const KEY = "gamverse.today-card-closed";
const dayOf = (atMs: number): string => new Date(atMs).toDateString();
const browserPlace = (): Place | null => { try { return window.localStorage; } catch { return null; } };

/** The card of the morning lies on the map until it is closed; the next day it is there again. */
export const todayCard = {
  isShown(nowMs: number, place: Place | null = browserPlace()): boolean { try { return place?.getItem(KEY) !== dayOf(nowMs); } catch { return true; } },
  close(nowMs: number, place: Place | null = browserPlace()): void { try { place?.setItem(KEY, dayOf(nowMs)); } catch { /* It comes back after a reload. */ } },
};
