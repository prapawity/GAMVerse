import { useEffect, useRef } from "react";
import type { ActivitySnapshot } from "@gammyverse/shared";
import type { ChatTransport } from "../social/chatTypes";
import { activityWorldFocused } from "./activityInput";
import { kartIntent, kartKeys } from "./kartInput";

const DRIVE_INTERVAL_MS = 100;

export function useKartInput(room: ChatTransport | null, active: ActivitySnapshot | undefined, blocked: boolean, heldKeys: Set<string>) {
  const driving = useRef(false);
  const press = useRef<(source: string, code?: string) => void>(() => {});
  const id = active?.kind === "kart" ? active.propId : undefined;
  const playing = !!id && active?.phase === "playing" && !blocked;
  driving.current = !!id;

  useEffect(() => {
    // Install before the office movement handler, including when joining mid-session.
    const key = (event: KeyboardEvent) => {
      if (!driving.current || !kartKeys.has(event.code)) return;
      const down = event.type === "keydown";
      if (!down) press.current(event.code);
      if (!activityWorldFocused(event)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (down && !event.repeat) press.current(event.code, event.code);
    };
    window.addEventListener("keydown", key, true);
    window.addEventListener("keyup", key, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("keyup", key, true);
    };
  }, []);

  useEffect(() => {
    if (id) heldKeys.clear();
    if (!id || !playing || !room) return;
    const inputs = new Map<string, string>();
    const send = () => room.send("activity-command", { propId: id, action: "drive", ...kartIntent(new Set(inputs.values())) });
    const stop = () => {
      if (!inputs.size) return;
      inputs.clear();
      send();
    };
    press.current = (source, code) => {
      if (code) inputs.set(source, code);
      else if (!inputs.delete(source)) return;
      send();
    };
    const timer = window.setInterval(() => { if (inputs.size) send(); }, DRIVE_INTERVAL_MS);
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    document.addEventListener("focusin", stop);
    return () => {
      clearInterval(timer);
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
      document.removeEventListener("focusin", stop);
      press.current = () => {};
      stop();
    };
  }, [room, id, playing, heldKeys]);
  return { driving, press };
}
