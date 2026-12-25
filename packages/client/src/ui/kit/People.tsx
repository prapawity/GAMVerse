import type { ReactNode } from "react";
import { useWords } from "../words/useWords";
import { Icon, StateIcon } from "./Icon";
import type { IconName, PersonState } from "./icons";

/** The name over a figure on the map. me: my own. live: is talking. pick: the person that the open panel speaks about. */
export function NameTag({ name, look = "other", state, icon, off }: { name: string; look?: "other" | "me" | "live" | "pick"; state?: PersonState; icon?: IconName; off?: boolean }) {
  return <span className={`k-tag is-${look}`}>{state ? <StateIcon state={state} /> : icon && <Icon name={icon} off={off} />}<span>{name}</span></span>;
}

export type TileVoice = "talking" | "micOn" | "micOff" | "handUp";
const VOICES = {
  talking: { icon: "talking", off: false, word: "tile.talking" }, micOn: { icon: "mic", off: false, word: "tile.micOn" },
  micOff: { icon: "mic", off: true, word: "tile.micOff" }, handUp: { icon: "hand", off: false, word: "tile.handUp" },
} as const satisfies Record<TileVoice, unknown>;

interface CameraTileProps {
  name: string;
  voice: TileVoice;
  /** The line is gone: the last picture turns grey and says so. */
  lineLost?: boolean;
  /** They stand here but have left the talk: nothing reaches them. */
  notListening?: boolean;
  /** A small tile: while somebody speaks, the green ground and the icon say it and the name stands alone. */
  brief?: boolean;
  /** The face that stands here while the camera is off. */
  face?: string | null;
  /** The running picture; nothing while the camera is off. */
  children?: ReactNode;
}

/** One person of a talk. The name stands on its own ground, so it is readable on every picture. */
export function CameraTile({ name, voice, lineLost = false, notListening = false, brief = false, face = null, children }: CameraTileProps) {
  const say = useWords(), { icon, off, word } = VOICES[voice], talking = voice === "talking" && !lineLost;
  return <figure className={`k-tile${talking ? " is-live" : ""}${lineLost ? " is-still" : notListening ? " is-apart" : ""}`}>
    {children ?? <span className="k-tile-off">{face ? <img src={face} alt="" draggable={false} /> : <Icon name="person" size="l" />}</span>}
    {notListening && !lineLost && <p className="k-tile-note">{say("tile.notListening")}</p>}
    <figcaption>{lineLost ? <Icon name="line" off /> : notListening ? <Icon name="ear" off /> : <Icon name={icon} off={off} />}<span className="k-cut">{talking && !brief ? say("talk.isTalking", { name }) : name}</span><span className="k-heard-only">{say(lineLost ? "tile.lineLost" : notListening ? "tile.notListening" : word)}</span></figcaption>
  </figure>;
}
