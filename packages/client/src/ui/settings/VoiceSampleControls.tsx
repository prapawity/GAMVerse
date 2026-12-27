import { useEffect, useRef, useState } from "react";
import { Button } from "../kit";
import { IconButton } from "../kit/IconButton";
import { useWords } from "../words/useWords";
import { startVoiceSample, type SampleState } from "./voiceSample";

interface Props { mic: string; speaker: string; reduce: boolean; playTone(): void; onStart(): void }

export function VoiceSample({ mic, speaker, reduce, playTone, onStart }: Props) {
  const say = useWords();
  const [state, setState] = useState<SampleState>("idle");
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => {
    setState("idle");
    return () => { cancel.current?.(); cancel.current = null; };
  }, [mic, speaker, reduce]);
  const active = state === "opening" || state === "live";
  const toggle = () => {
    if (active) return cancel.current?.();
    onStart();
    cancel.current = startVoiceSample({ mic, speaker, reduce }, setState);
  };
  return <div className="voice-sample">
    <Button kind={active ? "main" : "quiet"} icon="mic" off={active} word={say(active ? "sample.stop" : "sample.start")} onPress={toggle} />
    <IconButton icon="play" word={say("settings.playSound")} stopped={active} onPress={playTone} />
    <small role="status" className={state !== "idle" && !active ? "k-problem" : undefined}>
      {state === "idle" ? say("sample.hint") : say(`sample.${state}`)}
    </small>
  </div>;
}
