import { createContext, useContext, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { FrameState } from "./frameState";
import type { FrameStore } from "./frameStore";
import type { FrameViews, FrameWishes } from "./frameWishes";
import type { FrameRoom } from "./frameRoom";
import type { MainPlace } from "./nextStep";

interface Parts { readonly store: FrameStore; readonly wishes: FrameWishes; readonly views: Omit<FrameViews, "map"> }
interface Frame extends Parts { /** What was typed and not sent, by conversation; it outlives the panel. */ readonly drafts: Drafts }
const FrameContext = createContext<Frame | null>(null), RoomContext = createContext<FrameRoom | null>(null), MainContext = createContext<MainPlace>("none");

function given<T>(value: T | null): T {
  if (value === null) throw new Error("This part stands only inside OfficeFrame.");
  return value;
}

/** The newest functions behind one object that never changes, so that new functions do not draw the parts again. */
function useSteady<T extends object>(newest: T): T {
  const kept = useRef(newest);
  useLayoutEffect(() => { kept.current = newest; });
  return useMemo(() => new Proxy({} as T, {
    get: (_, name) => (...values: unknown[]) => (kept.current[name as keyof T] as (...values: unknown[]) => unknown)(...values),
  }), []);
}

/** Keeps what was typed; the office gives one that also survives a reload. */
export interface Drafts { get(chat: string): string | undefined; set(chat: string, text: string): unknown }

export function FrameProvider({ store, wishes, views, drafts: kept, children }: Parts & { drafts?: Drafts; children: ReactNode }) {
  const steadyWishes = useSteady(wishes), steadyViews = useSteady(views);
  const [own] = useState(() => new Map<string, string>()), drafts = kept ?? own;
  const frame = useMemo(() => ({ drafts, store, wishes: steadyWishes, views: steadyViews }), [drafts, store, steadyWishes, steadyViews]);
  return <FrameContext value={frame}>{children}</FrameContext>;
}
export const RoomProvider = RoomContext.Provider, MainProvider = MainContext.Provider;

export const useWishes = (): FrameWishes => given(useContext(FrameContext)).wishes;
export const useViews = (): Omit<FrameViews, "map"> => given(useContext(FrameContext)).views;
export const useDrafts = (): Drafts => given(useContext(FrameContext)).drafts;
/** How much room the window has for the chosen letters. */
export const useRoom = (): FrameRoom => given(useContext(RoomContext));
/** Where the one main button of the screen stands now. */
export const useMainPlace = (): MainPlace => useContext(MainContext);

/** One part of the state. The part must be a value or an object of the state itself, not one made here. */
export function useFrame<T>(part: (state: FrameState) => T): T {
  const { store } = given(useContext(FrameContext));
  const read = () => part(store.get());
  return useSyncExternalStore(store.subscribe, read, read);
}
