import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useSyncExternalStore, type ReactNode } from "react";
import type { FrameState } from "./frameState";
import { keepSame, type FrameStore } from "./frameStore";
import { MainProvider } from "./frameContext";
import { NEW_BUTTON_WAIT_MS, nextShown, type Shown } from "./heldSentence";
import { mainPlace, onCard, placeSteps, steps, type MainPlace, type Step } from "./nextStep";

interface Placed { readonly all: readonly Step[]; readonly card: Step | null; readonly bar: Step; readonly main: MainPlace }
function place(state: FrameState, phone: boolean): Placed {
  const all = steps(state), { card, bar } = placeSteps(all, state, phone);
  return { all: all.filter((step) => !onCard(step, state, phone)), card, bar, main: mainPlace(card ?? bar, state, phone) };
}

const CardContext = createContext<Step | null>(null), BarContext = createContext<Step | null>(null);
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
export function StepsProvider({ store, phone, children }: { store: FrameStore; phone: boolean; children: ReactNode }) {
  const read = useMemo(() => {
    let from: FrameState | null = null, placed: Placed | null = null;
    return () => {
      const state = store.get();
      if (state !== from || !placed) { from = state; placed = keepSame(placed, place(state, phone)); }
      return placed;
    };
  }, [store, phone]);
  const { all, card, bar, main } = useSyncExternalStore(store.subscribe, read, read), held = useHeld(bar, all);
  return <MainProvider value={main}><CardContext value={card}><BarContext value={held}>{children}</BarContext></CardContext></MainProvider>;
}

/** A button whose meaning has just changed does nothing for a moment, so that nobody presses the wrong thing. */
export function useSafePress(meaning: string): (press: () => void) => void {
  const since = useRef({ meaning, atMs: Number.NEGATIVE_INFINITY });
  useEffect(() => { if (since.current.meaning !== meaning) since.current = { meaning, atMs: performance.now() }; }, [meaning]);
  return (press) => { if (since.current.meaning === meaning && performance.now() - since.current.atMs >= NEW_BUTTON_WAIT_MS) press(); };
}
