import { useEffect, type KeyboardEvent, type MutableRefObject, type PointerEvent, type ReactNode } from "react";
import { useWords } from "../words/useWords";

interface HoldProps { readonly heldKeysRef: MutableRefObject<Set<string>>; readonly off: boolean; /** The held keys are different now. */ onChange(): void }

/** Four arrows for a finger, as a cross. They hold the same keys as a keyboard; through my own eyes left and right turn me. */
export function WalkPad({ turns, ...hold }: HoldProps & { readonly turns: boolean }) {
  const say = useWords(), arrow = (name: string, code: string, sign: string) => <HeldKey key={code} {...hold} name={name} code={code}>{sign}</HeldKey>;
  return <div className="walk-pad" role="group" aria-label={say("pad.name")}>
    {arrow(say("pad.forward"), "KeyW", "↑")}{arrow(say(turns ? "pad.turnLeft" : "pad.left"), turns ? "ArrowLeft" : "KeyA", "←")}{arrow(say("pad.back"), "KeyS", "↓")}{arrow(say(turns ? "pad.turnRight" : "pad.right"), turns ? "ArrowRight" : "KeyD", "→")}
  </div>;
}

function HeldKey({ heldKeysRef, off, onChange, name, code, children }: HoldProps & { readonly name: string; readonly code: string; readonly children: ReactNode }) {
  // The pad can go away under a held finger; its key must not stay pressed.
  useEffect(() => () => { heldKeysRef.current.delete(code); }, [code, heldKeysRef]);
  const press = () => { heldKeysRef.current.add(code); onChange(); }, letGo = () => { heldKeysRef.current.delete(code); onChange(); };
  const isPress = (event: KeyboardEvent) => event.code === "Enter" || event.code === "Space";
  return <button type="button" aria-label={name} disabled={off} onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={letGo} onBlur={letGo}
    onPointerDown={(event: PointerEvent<HTMLButtonElement>) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); press(); }}
    onKeyDown={(event) => { if (!isPress(event)) return; event.preventDefault(); if (!event.repeat) press(); }} onKeyUp={(event) => { if (isPress(event)) { event.preventDefault(); letGo(); } }}>{children}</button>;
}
