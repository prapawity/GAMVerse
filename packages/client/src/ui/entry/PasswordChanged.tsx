import { useEffect, useRef } from "react";
import { Button } from "../kit";
import { useWords } from "../words/useWords";

/** Stays until the person closes it, because the other devices have to sign in again. */
export function PasswordChanged({ onClose }: { onClose(): void }) {
  const say = useWords(), done = useRef<HTMLButtonElement>(null);
  useEffect(() => done.current?.focus(), []);
  return <><p role="status">{say("pass.changed")}</p><Button wide kind="main" icon="tick" buttonRef={done} word={say("done")} onPress={onClose} /></>;
}
