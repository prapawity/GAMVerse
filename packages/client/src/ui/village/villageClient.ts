import type {
  VillageLanguage,
  VillagePlacement,
  VillagePreview,
  VillageShelf,
  VillageStatus,
  VillageSwitch,
} from "@gammyverse/shared";
import { requestJson } from "../entry/plainRequest";
import { sayNow } from "../words/sayNow";

export type VillagePreviewSelection =
  | { action: "expand" }
  | { action: "history"; archiveId: string };
export interface VillageApi {
  status(signal?: AbortSignal): Promise<VillageStatus>;
  preview(
    language: VillageLanguage,
    signal?: AbortSignal,
    selection?: VillagePreviewSelection,
  ): Promise<VillagePreview>;
  shelf(signal?: AbortSignal): Promise<VillageShelf>;
  switch(input: VillageSwitch): Promise<VillageStatus>;
  place(input: VillagePlacement): Promise<VillageStatus>;
}
/** The server chooses the layout and free placement; no draft map or object coordinates are submitted. */
export function villageApi(
  endpoint: string,
  officeId: string,
  fetcher: typeof fetch = fetch,
): VillageApi {
  const base = `${endpoint}/offices/${encodeURIComponent(officeId)}/village`;
  const get = <T>(path: string, signal?: AbortSignal) =>
    requestJson<T>(`${base}${path}`, {
      failure: sayNow("village.failed"),
      signal,
      fetcher,
    });
  const post = <T>(path: string, body: VillageSwitch | VillagePlacement) =>
    requestJson<T>(`${base}${path}`, {
      method: "POST",
      body,
      failure: sayNow("village.failed"),
      fetcher,
    });
  return {
    status: (signal) => get("", signal),
    preview: (language, signal, selection) => {
      const query = new URLSearchParams({ language });
      if (selection) query.set("action", selection.action);
      if (selection?.action === "history")
        query.set("archiveId", selection.archiveId);
      return get(`/preview?${query}`, signal);
    },
    shelf: (signal) => get("/shelf", signal),
    switch: (input) => post("", input),
    place: (input) => post("/place", input),
  };
}
