import type { BarState } from "../kit/barLook";
import type { Wish } from "./frameWishes";

/** What a press on mic, camera or share asks for. A blocked mic cannot be switched on, so the browser is asked again; off always works. */
export function devicePress(device: "mic" | "camera" | "share", state: BarState): Wish {
  if (device !== "share" && state === "blocked") return ["tryDeviceAgain", device];
  const on = state !== "on" && state !== "lost";
  return device === "mic" ? ["setMic", on] : device === "camera" ? ["setCamera", on] : ["setShare", on];
}
