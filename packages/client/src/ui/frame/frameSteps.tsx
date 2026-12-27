import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { remainingDismissals } from "./cardChoices";
import type { FrameState } from "./frameState";
import { keepSame, type FrameStore } from "./frameStore";
import { MainProvider } from "./frameContext";
import { mayPress, nextShown, type Meant, type Shown } from "./heldSentence";
import { inBar, mainPlace, placeSteps, steps, type Step } from "./nextStep";

function place(state: FrameState, phone: boolean, editing: boolean, dismissed: readonly string[]) {
  const all = steps(state, editing), remaining = remainingDismissals(dismissed, all);
  const { card, bar, waiting } = placeSteps(all, state, phone, remaining);
  return { all: all.filter((step) => step !== card && inBar(step, state, phone)), card, bar, waiting, remaining, main: mainPlace(card ?? bar, state, phone) };
}
type Placed = ReturnType<typeof place>;

const CardContext = createContext<Step | null>(null), BarContext = createContext<Step | null>(null);
const QueueContext = createContext({ waiting: 0, dismiss: (_id: string) => {} });
export const useCardQueue = () => useContext(QueueContext);
export const useCardStep = (): Step | null => useContext(CardContext);
export const useBarStep = (): Step | null => useContext(BarContext);

/** The sentence of the bar, readable long enough. */
function useHeld(wanted: Step, all: readonly Step[]): Step {
  const [, askAgain] = useReducer((count: number) => count + 1, 0), held = useRef<Shown<Step> | null>(null);
  const present = held.current && all.find((step) => step.id === held.current!.step.id);
  const next = nextShown(held.current && { step: present ?? held.current.step, sinceMs: held.current.sinceMs }, wanted, Boolean(present), performance.now());
  held.current = next.shown;
  useEffect(() => {
    if (next.againInMs === null) return;
    const wait = setTimeout(askAgain, next.againInMs);
    return () => clearTimeout(wait);
  });
  return next.shown.step;
}

/** Works out once what happens now; only the parts that show it are drawn when it changes. */
export function StepsProvider({ store, phone, editing, children }: { store: FrameStore; phone: boolean; editing: boolean; children: ReactNode }) {
  const [dismissed, setDismissed] = useState<readonly string[]>([]);
  const read = useMemo(() => {
    let from: FrameState | null = null, placed: Placed | null = null;
    return () => {
      const state = store.get();
      if (state !== from || !placed) { from = state; placed = keepSame(placed, place(state, phone, editing, dismissed)); }
      return placed;
    };
  }, [store, phone, editing, dismissed]);
  const { all, card, bar, waiting, remaining, main } = useSyncExternalStore(store.subscribe, read, read), held = useHeld(bar, all);
  useEffect(() => { if (remaining !== dismissed) setDismissed(remaining); }, [remaining, dismissed]);
  const queue = useMemo(() => ({ waiting, dismiss: (id: string) => setDismissed(ids => [...ids, id]) }), [waiting]);
  return <MainProvider value={main}><CardContext value={card}><QueueContext value={queue}><BarContext value={held}>{children}</BarContext></QueueContext></CardContext></MainProvider>;
}

/** A button whose meaning (meaningOf) has just changed does nothing for a moment, so that nobody presses the wrong thing. */
export function useSafePress(meaning: string): (press: () => void) => void {
  const meant = useRef<Meant>({ meaning, sinceMs: Number.NEGATIVE_INFINITY });
  useEffect(() => { if (meant.current.meaning !== meaning) meant.current = { meaning, sinceMs: performance.now() }; }, [meaning]);
  return (press) => { if (mayPress(meant.current, meaning, performance.now())) press(); };
}
