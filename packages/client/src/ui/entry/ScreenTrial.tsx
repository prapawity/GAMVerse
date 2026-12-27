import { useEffect, useRef, useState } from "react";
import { Button } from "../kit";
import { refusedAnswer } from "../settings/permissionAnswer";
import { useWords } from "../words/useWords";
import type { PlainKey } from "../words/words";

/** Private display preview. A late browser choice must not outlive this page. */
export function ScreenTrial() {
  const say = useWords();
  const active = useRef<AbortController | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<PlainKey | null>(null);
  useEffect(() => {
    const close = () => active.current?.abort();
    window.addEventListener("pagehide", close);
    return () => {
      window.removeEventListener("pagehide", close);
      close();
    };
  }, []);

  async function start() {
    if (active.current) return;
    const trial = new AbortController();
    active.current = trial;
    trial.signal.addEventListener("abort", () => {
      active.current = null;
      setStream(null);
      setAsking(false);
    }, { once: true });
    setAsking(true);
    setMessage(null);
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) throw new DOMException("", "NotSupportedError");
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const release = () => display.getTracks().forEach(track => track.stop());
      if (trial.signal.aborted) return release();
      trial.signal.addEventListener("abort", release, { once: true });
      const video = display.getVideoTracks()[0];
      if (!video || video.readyState === "ended") throw new DOMException("", "AbortError");
      video.addEventListener("ended", () => trial.abort(), { signal: trial.signal });
      setStream(display);
      setAsking(false);
    } catch (error) {
      if (trial.signal.aborted) return;
      trial.abort();
      setMessage(refusedAnswer("screen", error instanceof DOMException ? error.name : "").say);
    }
  }

  return <div className="way-in-display">
    <Button wide icon="screen" off={!!stream} busy={asking}
      word={say(stream ? "wayIn.stopDisplay" : asking ? "wayIn.choosingDisplay" : "wayIn.tryDisplay")}
      onPress={() => stream ? active.current?.abort() : void start()} />
    {stream && <video autoPlay muted playsInline aria-label={say("wayIn.localDisplay")}
      ref={node => { if (node && node.srcObject !== stream) node.srcObject = stream; }} />}
    {(message || stream) && <p role="status">{say(message ?? "wayIn.localDisplay")}</p>}
  </div>;
}
