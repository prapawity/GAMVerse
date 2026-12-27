import {
  canPlaceFromShelf,
  isVillageSwitch,
  isVillageVersions,
  type VillageLanguage,
  type VillageAction,
  type VillageSwitch,
  VillagePreview,
  VillageProblemCode,
  VillageShelf,
  VillageStatus,
} from "@gammyverse/shared";
import { PlainError } from "../entry/plainRequest";
import type { VillageApi, VillagePreviewSelection } from "./villageClient";

export type VillageProblem = VillageProblemCode | "unknown" | "failed";
export type VillagePending = "load" | "preview" | "switch" | "place" | null;
export type VillageView = Readonly<{
  status: VillageStatus | null;
  preview: VillagePreview | null;
  selection: VillagePreviewSelection | null;
  shelf: VillageShelf | null;
  pending: VillagePending;
  problem: VillageProblem | null;
  notice: VillageAction | "read" | "placed" | null;
  placed: VillageStatus["placedProp"] | null;
  placedName: string | null;
}>;
const CODES: readonly VillageProblemCode[] = [
  "denied",
  "stale",
  "disabled",
  "no-space",
  "bookings",
  "desks",
  "limit",
  "unavailable",
  "invalid",
  "native",
  "busy",
  "switch-limit",
];
export function villageProblem(cause: unknown): VillageProblem {
  if (!(cause instanceof PlainError)) return "failed";
  if (cause.failure.kind === "away" || cause.failure.kind === "offline")
    return "unknown";
  const answer = cause.failure.answer;
  const code =
    typeof answer === "object" && answer !== null && "code" in answer
      ? answer.code
      : null;
  return typeof code === "string" && CODES.includes(code as VillageProblemCode)
    ? (code as VillageProblemCode)
    : cause.failure.kind === "signedOut"
      ? "denied"
      : "failed";
}
export const ownsVillageOffice = (
  ownerUsername: string,
  username: string,
): boolean => ownerUsername === username;

/** A write is never repeated after a lost reply. A fresh state is read, and a new preview requires a new confirmation. */
export class VillageOffice {
  private state: VillageView = {
    status: null,
    preview: null,
    selection: null,
    shelf: null,
    pending: null,
    problem: null,
    notice: null,
    placed: null,
    placedName: null,
  };
  private listeners = new Set<() => void>();
  private generation = 0;
  private stopped = false;
  private reading: AbortController | null = null;
  constructor(
    private readonly api: VillageApi,
    private readonly committed: (status: VillageStatus) => void = () => {},
  ) {}
  readonly read = () => this.state;
  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private show(change: Partial<VillageView>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }
  private async current(
    signal?: AbortSignal,
  ): Promise<{ status: VillageStatus; shelf: VillageShelf | null }> {
    const status = await this.api.status(signal);
    const shelf =
      status.state === "village" ? await this.api.shelf(signal) : null;
    return { status, shelf };
  }
  start(): void {
    this.stopped = false;
    void this.load();
  }
  readonly load = async (): Promise<void> => {
    if (this.stopped || this.state.pending) return;
    const generation = ++this.generation,
      reading = (this.reading = new AbortController());
    this.show({ pending: "load" });
    try {
      const answer = await this.current(reading.signal);
      if (this.alive(generation))
        this.show({
          ...answer,
          preview: null,
          selection: null,
          problem: null,
          pending: null,
        });
    } catch (cause) {
      if (this.alive(generation))
        this.show({ pending: null, problem: villageProblem(cause) });
    }
  };
  readonly preview = async (
    language: VillageLanguage,
    selection?: VillagePreviewSelection,
  ): Promise<void> => {
    if (this.stopped || this.state.pending) return;
    const generation = ++this.generation,
      reading = (this.reading = new AbortController());
    this.show({
      pending: "preview",
      selection: selection ?? null,
      notice: null,
      problem: null,
      placed: null,
    });
    try {
      const preview = await this.api.preview(
        language,
        reading.signal,
        selection,
      );
      if (this.alive(generation)) {
        if (!villagePreviewMatches(preview, language, selection))
          this.show({ preview: null, pending: null, problem: "invalid" });
        else this.show({ preview, pending: null });
      }
    } catch (cause) {
      if (this.alive(generation))
        this.show({ pending: null, problem: villageProblem(cause) });
    }
  };
  readonly confirm = async (): Promise<void> => {
    const preview = this.state.preview;
    if (
      !preview ||
      this.state.problem === "unknown" ||
      this.stopped ||
      this.state.pending
    )
      return;
    const input = villageSwitchForPreview(preview);
    if (!input) return;
    await this.write("switch", () => this.api.switch(input), preview.action);
  };

  readonly place = async (propId: string, name: string): Promise<void> => {
    const shelf = this.state.shelf;
    if (
      !shelf ||
      this.state.status?.state !== "village" ||
      !shelf.items.some(
        (item) => item.id === propId && canPlaceFromShelf(item),
      ) ||
      this.state.problem === "unknown" ||
      this.stopped ||
      this.state.pending
    )
      return;
    this.show({ placedName: name });
    await this.write(
      "place",
      () => this.api.place({ propId, versions: shelf.versions }),
      "placed",
    );
  };
  private async write(
    pending: "switch" | "place",
    action: () => Promise<VillageStatus>,
    notice: NonNullable<VillageView["notice"]>,
  ): Promise<void> {
    const generation = ++this.generation;
    this.show({ pending, problem: null, placed: null });
    try {
      const status = await action();
      if (!this.alive(generation)) return;
      try {
        this.committed(status);
      } catch {
        /* Realtime and later map reads can refresh a confirmed commit. */
      }
      this.show({
        status,
        preview: null,
        shelf: status.state === "village" ? this.state.shelf : null,
        selection: null,
        notice,
        placed: status.placedProp ?? null,
      });
      try {
        const shelf =
          status.state === "village" ? await this.api.shelf() : null;
        if (this.alive(generation)) this.show({ shelf, pending: null });
      } catch {
        if (this.alive(generation))
          this.show({ pending: null, problem: "unavailable" });
      }
    } catch (cause) {
      if (!this.alive(generation)) return;
      const problem = villageProblem(cause);
      if (problem === "unknown" || problem === "stale") {
        try {
          const answer = await this.current();
          if (this.alive(generation))
            this.show({
              ...answer,
              preview: null,
              pending: null,
              problem,
              notice: "read",
            });
        } catch {
          if (this.alive(generation))
            this.show({ pending: null, problem, notice: null });
        }
      } else this.show({ pending: null, problem });
    }
  }
  /** Escape goes back from a preview first. A submitted write keeps its confirmation visible until it settles. */
  readonly beforeClose = (): boolean => {
    if (this.state.pending === "switch" || this.state.pending === "place")
      return true;
    if (!this.state.preview && this.state.pending !== "preview") return false;
    this.generation++;
    this.reading?.abort();
    this.show({ preview: null, selection: null, pending: null });
    return true;
  };
  private alive(generation: number) {
    return !this.stopped && generation === this.generation;
  }
  dispose(): void {
    this.stopped = true;
    this.generation++;
    this.reading?.abort();
    this.state = { ...this.state, pending: null };
  }
}

function switchPayload(preview: VillagePreview): VillageSwitch {
  return {
    action: preview.action,
    language: preview.language,
    versions: preview.versions,
    ...(preview.archiveId !== undefined
      ? { archiveId: preview.archiveId }
      : {}),
    ...(preview.previewKey !== undefined
      ? { previewKey: preview.previewKey }
      : {}),
  };
}
/** An old server must never silently turn an explicit upgrade or archive request into its default move. */
export function villagePreviewMatches(
  preview: VillagePreview,
  language: VillageLanguage,
  selection?: VillagePreviewSelection,
): boolean {
  if (preview.language !== language) return false;
  if (!selection)
    return (
      preview.action === "move" ||
      preview.action === "restore" ||
      preview.action === "return"
    );
  if (
    preview.action !== selection.action ||
    (selection.action === "history" &&
      preview.archiveId !== selection.archiveId)
  )
    return false;
  if (preview.blocked !== undefined) {
    return (
      (preview.blocked === "desks" ||
        preview.blocked === "bookings" ||
        preview.blocked === "limit") &&
      isVillageVersions(preview.versions)
    );
  }
  return isVillageSwitch(switchPayload(preview));
}
/** Confirmation sends only the validated server selection, key and versions, never a client map. */
export function villageSwitchForPreview(
  preview: VillagePreview,
): VillageSwitch | null {
  const input = switchPayload(preview);
  return !preview.blocked && isVillageSwitch(input) ? input : null;
}
