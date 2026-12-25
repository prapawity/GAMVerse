import type { ReactNode } from "react";
import { useWords } from "../words/useWords";
import { Button, Icon, type IconName } from "../kit";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import { useCardStep, useSafePress } from "./frameSteps";
import { grant } from "./frameWishes";
import { speak, speakAll, type Act } from "./nextStep";

function AskCard({ icon, off, title, text, alarm, children }: { icon: IconName; off?: boolean; title: string; text?: string; alarm?: boolean; children: ReactNode }) {
  return <section className={`k-card f-ask${alarm ? " is-alarm" : ""}`} role={alarm ? "alert" : "status"} data-covers-map>
    <span className="f-ask-picture"><Icon name={icon} off={off} size="m" /></span>
    <div><h2>{title}</h2>{text && <p>{text}</p>}</div>
    <div className="f-ask-acts">{children}</div>
  </section>;
}

/** What needs an answer stands on the map, always at the same place. It never takes the focus away from what somebody is typing. */
export function StepCard() {
  const say = useWords(), wishes = useWishes(), { phone } = useRoom(), step = useCardStep(), main = useMainPlace(), line = useFrame((state) => state.line.state), safely = useSafePress(step?.id ?? "");
  if (line === "lost") return <AskCard alarm icon="line" off title={say("line.lost")} text={say("line.lostHelp")}><Button kind="main" icon="turn" word={say("tryAgain")} onPress={() => wishes.tryLineAgain()} /></AskCard>;
  if (line === "elsewhere") return <AskCard alarm icon="screen" title={say("step.elsewhere")} text={say("step.elsewhereHelp")}><Button kind="main" icon="tick" word={say("step.useHere")} onPress={() => wishes.useHere()} /></AskCard>;
  if (!step) return null;
  const button = (act: Act, kind: "main" | "quiet") => <Button key={act.wish.join(" ")} kind={kind} icon={act.icon} word={speak(say, act.word)} onPress={() => safely(() => grant(wishes, act.wish))} />;
  return <AskCard icon={step.icon} off={step.off} alarm={step.look === "problem"} title={speak(say, step.text)} text={speakAll(say, step.sub)}>
    {[...step.others ?? []].reverse().map((act) => button(act, "quiet"))}{step.main && button(step.main, main === "card" || phone ? "main" : "quiet")}
  </AskCard>;
}
