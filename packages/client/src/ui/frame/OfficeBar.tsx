import type { WordKey } from "../words/words";
import { useWords } from "../words/useWords";
import { useShownSettings } from "../../settings/browserSettings";
import { BarButton, BarLine, BarLines, barWord, Button, StateIcon, Icon, type IconName, type PersonState } from "../kit";
import { heardLine, seenLine, type AudienceLine } from "./audience";
import { hasLongWords } from "./frameRoom";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import { useBarStep, useCardStep, useSafePress } from "./frameSteps";
import { grant } from "./frameWishes";
import { devicePress } from "./devicePress";
import { dockTools } from "./dockTools";
import { meaningOf } from "./heldSentence";
import { speak, speakAll } from "./said";
import { barAct, ORDER, returnActions, type Act } from "./nextStep";
import { keepSame } from "./frameStore";

import { shortPhoneTalkActionsAvailable } from "./shortPhoneTalkTools";
import { talkCount } from "./talkRoster";
import { useRef } from "react";

const STATE_SHORT = { free: "me.free", busy: "me.busy", meeting: "me.meeting", lunch: "me.lunch", coffee: "me.break", soon: "me.soon", restroom: "me.restroom", away: "me.away", off: "person.off" } as const satisfies Record<PersonState, WordKey>;

const DEVICES = {
  mic: { icon: "mic", off: "mic.turnOn", on: "mic.turnOff", blocked: "mic.blocked", why: "mic.blockedHelp" },
  camera: { icon: "camera", off: "camera.turnOn", on: "camera.turnOff", blocked: "camera.blocked", why: "camera.blockedHelp" },
  share: { icon: "share", off: "share.start", on: "share.stop", blocked: "share.blocked", why: "share.blockedHelp" },
} as const satisfies Record<string, { icon: IconName; off: WordKey; on: WordKey; blocked: WordKey; why: WordKey }>;

/** Large letters or a talk leave less room: the same said in fewer words. */
function useLongWords(): boolean {
  const { letters, language } = useShownSettings(), inTalk = useFrame((state) => state.talk !== null);
  useRoom(); // drawn again with the size of the window
  return hasLongWords(window.innerWidth, letters, language, inTalk);
}

function DeviceButton({ device }: { device: keyof typeof DEVICES }) {
  const say = useWords(), wishes = useWishes(), main = useMainPlace(), state = useFrame((frame) => frame[device]?.state), { icon, why, ...keys } = DEVICES[device];
  if (!state) return null;
  const words = { off: say(keys.off), on: say(keys.on), blocked: say(keys.blocked) };
  const press = () => grant(wishes, devicePress(device, state));
  return <BarButton compact icon={icon} state={state} word={barWord(state, words)} plain={device === "share" && state !== "blocked"} why={state === "blocked" ? say(why) : undefined} kind={device === "mic" && main === "mic" ? "main" : "quiet"} onPress={press} />;
}

/** Drawn again only when a sentence changes. */
function useLine(line: typeof heardLine): AudienceLine {
  const before = useRef<AudienceLine | null>(null);
  return useFrame((state) => (before.current = keepSame(before.current, line(state))));
}
const counted = (say: ReturnType<typeof useWords>, key: WordKey, count: number) => (say as (key: WordKey, places: { count: number }) => string)(key, { count });

function AudienceLines() {
  const say = useWords(), wide = useLongWords(), heard = useLine(heardLine), seen = useLine(seenLine);
  const audio = useFrame(state => state.mic.state === "on" || state.mic.state === "lost" || state.audience.toAll);
  const video = useFrame(state => !!state.audience.allSee || [state.camera, state.share].some(device => device?.state === "on" || device?.state === "lost"));
  const words = (line: AudienceLine) => counted(say, wide ? line.key : line.short, line.count);
  return <BarLines>
    {audio && <BarLine icon="ear" look={heard.look} words={words(heard)} />}
    {video && <BarLine icon="eye" look={seen.look} words={words(seen)} />}
  </BarLines>;
}

/** My face and my state; opens the panel "Me". */
function MeButton() {
  const say = useWords(), wishes = useWishes(), state = useFrame((frame) => frame.me.state), open = useFrame((frame) => frame.open === "me");
  const name = say("me.freeOrBusy") + " · " + say(STATE_SHORT[state]);
  return <button type="button" aria-label={name} className={`k-bar-btn f-me${open ? " is-open" : ""}`} aria-expanded={open} onClick={() => wishes.open(open ? null : "me")}>
    <span className="k-tool-hint" aria-hidden="true">{name}</span>
    <StateIcon state={state} />
  </button>;
}

export function ChatButton() {
  const say = useWords(), wishes = useWishes(), unread = useFrame((state) => state.chat.unread), open = useFrame((state) => state.open === "chat");
  return <BarButton compact expanded={open} icon="chat" word={say("rail.chat")} count={unread} countName={say("badge.messages", { count: unread })} onPress={() => wishes.open(open ? null : "chat")} />;
}

/** One sentence about what happens now, and its next step. The sentence gives way, whatever name stands in it: no button of the bar ever moves for it. */
function Now() {
  const say = useWords(), step = useBarStep()!, wide = useLongWords(), wishes = useWishes(), main = useMainPlace(), open = useFrame((state) => state.open), inTalk = useFrame((state) => state.talk !== null), { letters } = useShownSettings();
  const act = inTalk ? undefined : barAct(step, open), safely = useSafePress(meaningOf(step, [act?.wish])), { text, sub } = (!wide && step.brief) || step;
  const recording = useFrame(state => !!state.talk?.recording);
  if (step.id === "talk" && !recording) return null;
  if (step.id === "none") return null;
  const sentence = <><strong className={sub.length > 0 ? "k-cut" : "f-now-alone"}>{speak(say, text)}</strong>{sub.length > 0 && <span className="k-cut">{speakAll(say, sub)}</span>}</>;
  // Large letters in a talk leave the room to the buttons. A problem is always said.
  if (inTalk && !recording && letters > 100 && step.look !== "problem") return null;
  const sharesSpace = act?.wish[0] === "stopWalking";
  const compact = !wide && sharesSpace ? "step.stopTravel" : null;
  const action = act && <BarButton side={!compact} icon={act.icon} word={compact ? say(compact) : speak(say, act.word)}
    label={compact ? speak(say, act.word) : undefined} kind={main === "bar" ? "main" : "quiet"} onPress={() => safely(() => grant(wishes, act.wish, step.id))} />;
  return <>
    <div className={`f-now${wide ? "" : " is-narrow"}`} role={sharesSpace ? undefined : "status"}>
      {(wide || step.look === "problem") && <span className={`f-now-picture is-${step.look ?? "usual"}`}><Icon name={step.icon} off={step.off} size="m" /></span>}
      {step.rank === ORDER.indexOf("appointment")
        ? <button type="button" className="f-now-words" aria-expanded={open === "today"} onClick={() => wishes.open(open === "today" ? null : "today")}>{sentence}</button>
        : <span className="f-now-words" role={sharesSpace ? "status" : undefined}>{sentence}</span>}
      {sharesSpace && action}
    </div>
    {!sharesSpace && action}
  </>;
}

function HandButton() {
  const say = useWords(), wishes = useWishes();
  const handUp = useFrame(state => state.talk?.myHandUp ?? state.me.handUp ?? false);
  const lost = useFrame(state => state.line.state === "lost" || state.line.state === "elsewhere");
  return <>
    {!lost && <BarButton compact pressed={handUp} icon="hand" word={say(handUp ? "hand.down" : "hand.up")} kind={handUp ? "main" : "quiet"} onPress={() => wishes.raiseHand(!handUp)} />}
  </>;
}

function HeadphonesButton() {
  const say = useWords(), wishes = useWishes(), muted = useFrame(state => state.me.hearsNobody);
  return <BarButton compact icon="headphones" state={muted ? "off" : undefined}
    word={say(muted ? "voice.hearAgain" : "voice.stopHearing")} onPress={() => wishes.hearOthers(muted)} />;
}

function ReactionsButton() {
  const say = useWords(), wishes = useWishes(), open = useFrame(state => state.open === "react");
  return <BarButton compact expanded={open} icon="react" word={say("react")} onPress={() => wishes.open(open ? null : "react")} />;
}

function ParticipantsButton() {
  const say = useWords(), wishes = useWishes(), count = useFrame(talkCount), open = useFrame(state => state.open === "talk");
  const available = useFrame(state => shortPhoneTalkActionsAvailable(!!state.talk, state.line.state));
  return available ? <BarButton compact expanded={open} icon="inTalk" word={say("talk.inIt")} label={say("talk.count", { count })} onPress={() => wishes.open(open ? null : "talk")} /> : null;
}

/** Secondary actions stay outside the media controls. */
export function ReturnActions() {
  const say = useWords(), wishes = useWishes(), { phone } = useRoom(), bar = useBarStep()!, card = useCardStep();
  const previous = useRef<readonly Act[]>([]);
  const actions = useFrame(state => (previous.current = keepSame(previous.current, returnActions(state, phone, card, bar))));
  const safely = useSafePress(meaningOf(null, actions.map(action => action.wish)));
  if (!actions.length) return null;
  return <div className="f-returns" data-covers-map>
    {actions.map(action => <Button key={action.wish[0]} icon={phone ? undefined : action.icon} word={speak(say, action.word)} onPress={() => safely(() => grant(wishes, action.wish))} />)}
  </div>;
}

function DeskButton() {
  const say = useWords(), wishes = useWishes(), room = useRoom(), card = useCardStep(), bar = useBarStep();
  const available = useFrame(state => dockTools({ ...state, inTalk: state.talk !== null }, room, card, bar).desk);
  return available ? <BarButton compact icon="desk" word={say("me.goToMyDesk")} onPress={() => wishes.goToMyDesk()} /> : null;
}

/** Keep privacy status and navigation separate from the floating media controls. */
export function OfficeBar({ strip = false }: { strip?: boolean }) {
  const say = useWords(), wishes = useWishes(), { phone } = useRoom(), mayShare = useFrame(state => state.share !== null);
  return <footer className="f-bottom">
    <div className="f-context">
      {phone && !mayShare && <ChatButton />}
      {!strip && <ParticipantsButton />}
      {!phone && <Now />}
    </div>
    <div className="f-media-dock" role="group" aria-label={say("bar.name")}>
      <div className="f-dock-media">
        <DeviceButton device="mic" />
        <HeadphonesButton />
        <DeviceButton device="camera" />
        <DeviceButton device="share" />
        <ReactionsButton />
        <HandButton />
      </div>
      <div className="f-dock-status"><MeButton /></div>
      <div className="f-dock-exit">
        <DeskButton />
        <BarButton compact icon="leave" word={say("menu.leaveOffice")} kind="danger" onPress={() => wishes.open("leave")} />
      </div>
    </div>
    <AudienceLines />
  </footer>;
}
