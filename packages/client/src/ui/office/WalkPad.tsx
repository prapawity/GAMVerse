import { useLayoutEffect, useMemo, useRef, type KeyboardEvent, type MutableRefObject, type PointerEvent, type ReactNode } from "react";
import { walkKey } from "./walkKey";
import { useWords } from "../words/useWords";

interface HoldProps { readonly heldKeysRef: MutableRefObject<Set<string>>; readonly off: boolean; /** The held keys are different now. */ onChange(): void }

/** Four arrows for a finger, as a cross. They hold the same keys as a keyboard; through my own eyes left and right turn me. */
export function WalkPad({ turns, ...hold }: HoldProps & { readonly turns: boolean }) {
  const say = useWords(), arrow = (name: string, code: string, sign: string) => <HeldKey key={code} {...hold} name={name} code={code}>{sign}</HeldKey>;
  return <div className="walk-pad" data-owns-space data-covers-map role="group" aria-label={say("pad.name")}>
    {arrow(say("pad.forward"), "KeyW", "↑")}{arrow(say(turns ? "pad.turnLeft" : "pad.left"), turns ? "ArrowLeft" : "KeyA", "←")}{arrow(say("pad.back"), "KeyS", "↓")}{arrow(say(turns ? "pad.turnRight" : "pad.right"), turns ? "ArrowRight" : "KeyD", "→")}
  </div>;
}

function HeldKey({ heldKeysRef, off, onChange, name, code, children }: HoldProps & { readonly name: string; readonly code: string; readonly children: ReactNode }) {
  const notify = useRef(onChange);
  useLayoutEffect(() => { notify.current = onChange; });
  const { press, release } = useMemo(() => walkKey(heldKeysRef.current, code, () => notify.current()), [heldKeysRef, code]);
  // Leaving the map or hiding the arrows must also send the new movement intent.
  useLayoutEffect(() => release, [release, off]);
  const isPress = (event: KeyboardEvent) => event.code === "Enter" || event.code === "Space";
  return <button type="button" aria-label={name} disabled={off} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onBlur={release}
    onPointerDown={(event: PointerEvent<HTMLButtonElement>) => { if (event.button !== 0) return; event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); press(); }}
    onKeyDown={(event) => { if (!isPress(event)) return; event.preventDefault(); if (!event.repeat) press(); }} onKeyUp={(event) => { if (isPress(event)) { event.preventDefault(); release(); } }}>{children}</button>;
}
