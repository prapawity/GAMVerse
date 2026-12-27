import type { WordKey } from "../words/words";
import { useWords } from "../words/useWords";
import { useShownSettings } from "../../settings/browserSettings";
import { Bar, BarButton, BarLine, BarLines, barWord, Button, Face, Icon, type IconName, type PersonState } from "../kit";
import { HEARD_KEYS, HEARD_SHORT_KEYS, heardLine, SEEN_KEYS, SEEN_SHORT_KEYS, seenLine, type AudienceLine } from "./audience";
import { hasLongWords } from "./frameRoom";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import { useBarStep, useCardStep, useSafePress } from "./frameSteps";
import { grant } from "./frameWishes";
import { devicePress } from "./devicePress";
import { idleDoor, idleShortWord } from "./dockTools";
import { meaningOf } from "./heldSentence";
import { speak, speakAll } from "./said";
import { barAct, ORDER, returnActions, type Act } from "./nextStep";
import { keepSame } from "./frameStore";
import { talkButton, talkCount } from "./talkRoster";
import { useRef } from "react";

/** The largest office. The sentences keep room for this number, so that the buttons beside them never move. */
const MOST_PEOPLE = 100;
const STATE_SHORT = { free: "me.free", busy: "me.busy", meeting: "me.meeting", lunch: "me.lunch", coffee: "me.break", soon: "me.soon", away: "me.away", off: "me.away" } as const satisfies Record<PersonState, WordKey>;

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
  const say = useWords(), wishes = useWishes(), main = useMainPlace(), long = useLongWords(), state = useFrame((frame) => frame[device]?.state), { icon, why, ...keys } = DEVICES[device];
  if (!state) return null;
  const words = { off: say(!long && device === "camera" ? "camera.turnOnShort" : keys.off), on: say(!long && device === "share" ? "share.stopShort" : !long && device === "camera" ? "camera.turnOffShort" : keys.on), blocked: say(keys.blocked) };
  const press = () => grant(wishes, devicePress(device, state));
  return <BarButton icon={icon} state={state} word={barWord(state, words)} plain={device === "share" && state !== "blocked"} words={[words.off, words.on]} why={state === "blocked" ? say(why) : undefined} kind={device === "mic" && main === "mic" ? "main" : "quiet"} onPress={press} />;
}

/** Drawn again only when a sentence changes. */
function useLine(line: typeof heardLine): AudienceLine {
  const before = useRef<AudienceLine | null>(null);
  return useFrame((state) => (before.current = keepSame(before.current, line(state))));
}
const counted = (say: ReturnType<typeof useWords>, key: WordKey, count: number) => (say as (key: WordKey, places: { count: number }) => string)(key, { count });

function AudienceLines() {
  const say = useWords(), wide = useLongWords(), heard = useLine(heardLine), seen = useLine(seenLine), sharing = useFrame((state) => state.share !== null && state.share.state !== "off");
  const words = (line: AudienceLine) => counted(say, wide ? line.key : line.short, line.count);
  const widest = (keys: readonly WordKey[]) => keys.map((key) => counted(say, key, MOST_PEOPLE));
  const seenKeys = wide ? SEEN_KEYS : SEEN_SHORT_KEYS;
  return <BarLines>
    <BarLine icon="ear" look={heard.look} words={words(heard)} all={widest(wide ? HEARD_KEYS : HEARD_SHORT_KEYS)} />
    <BarLine icon="eye" look={seen.look} words={words(seen)} all={widest(sharing ? seenKeys : seenKeys.filter((key) => !/screen|both/.test(key)))} />
  </BarLines>;
}

/** My face and my state; opens the panel "Me". */
function MeButton() {
  const say = useWords(), wishes = useWishes(), picture = useFrame((state) => state.me.picture), state = useFrame((frame) => frame.me.state), open = useFrame((frame) => frame.open === "me");
  return <button type="button" className={`k-bar-btn f-me${open ? " is-open" : ""}`} aria-expanded={open} onClick={() => wishes.open(open ? null : "me")}>
    <Face picture={picture} state={state} size="s" /><span className="k-heard-only">{say("rail.me")}</span><span>{say(STATE_SHORT[state])}</span>
  </button>;
}

export function ChatButton() {
  const say = useWords(), wishes = useWishes(), unread = useFrame((state) => state.chat.unread), open = useFrame((state) => state.open === "chat");
  return <BarButton icon="chat" word={say("rail.chat")} count={unread} countName={say("badge.messages", { count: unread })} onPress={() => wishes.open(open ? null : "chat")} />;
}

/** One sentence about what happens now, and its next step. The sentence gives way, whatever name stands in it: no button of the bar ever moves for it. */
function Now() {
  const say = useWords(), step = useBarStep()!, wide = useLongWords(), wishes = useWishes(), main = useMainPlace(), open = useFrame((state) => state.open), inTalk = useFrame((state) => state.talk !== null), { letters } = useShownSettings();
  const act = inTalk ? undefined : barAct(step, open), safely = useSafePress(meaningOf(step, [act?.wish])), { text, sub } = (!wide && step.brief) || step;
  const sentence = <><strong className={sub.length > 0 ? "k-cut" : "f-now-alone"}>{speak(say, text)}</strong>{sub.length > 0 && <span className="k-cut">{speakAll(say, sub)}</span>}</>;
  // Large letters in a talk leave the room to the buttons. A problem is always said.
  if (inTalk && letters > 100 && step.look !== "problem") return null;
  // Idle and walking actions share the flexible sentence's space, keeping the media bar fit steady.
  const door = idleDoor(step), stopping = act?.wish[0] === "stopWalking", sharesSpace = !!door || stopping;
  const compact = !wide && (door ? idleShortWord(door) : stopping ? "step.stopTravel" : null);
  const action = act && <BarButton side={!compact} icon={act.icon} word={compact ? say(compact) : speak(say, act.word)}
    label={compact ? speak(say, act.word) : undefined} kind={main === "bar" ? "main" : "quiet"} onPress={() => safely(() => grant(wishes, act.wish, step.id))} />;
  return <>
    {wide && <span className="f-rule" aria-hidden="true" />}
    <div className={`f-now${wide ? "" : " is-narrow"}`} role={sharesSpace ? undefined : "status"} data-gives-way>
      {(wide || step.look === "problem") && <span className={`f-now-picture is-${step.look ?? "usual"}`}><Icon name={step.icon} off={step.off} size="m" /></span>}
      {step.rank === ORDER.indexOf("appointment")
        ? <button type="button" className="f-now-words" aria-expanded={open === "today"} onClick={() => wishes.open(open === "today" ? null : "today")}>{sentence}</button>
        : <span className="f-now-words" role={sharesSpace ? "status" : undefined}>{sentence}</span>}
      {sharesSpace && action}
    </div>
    {!sharesSpace && action}
  </>;
}

function TalkTools() {
  const say = useWords(), wishes = useWishes(), kind = useFrame((state) => state.talk?.kind), { phone } = useRoom(), long = useLongWords(), handUp = useFrame((state) => state.talk?.myHandUp ?? false), lost = useFrame((state) => state.line.state === "lost" || state.line.state === "elsewhere"), open = useFrame((state) => state.open);
  const count = useFrame(talkCount);
  if (!kind) return null;
  const title = say(kind !== "meeting" ? "talk.inIt" : long ? "talk.inMeeting" : "talk.inMeetingShort");
  const people = phone || count === 1 ? talkButton(say, count) : title;
  const leave = say(phone ? "talk.leaveShort" : !long ? "talk.leaveNarrow" : kind === "meeting" ? "meeting.leave" : "talk.leave");
  return <div className="f-tools">
    {!lost && <><BarButton icon="hand" word={say(handUp ? "hand.down" : "hand.up")} words={[say("hand.up"), say("hand.down")]} kind={handUp ? "main" : "quiet"} onPress={() => wishes.raiseHand(!handUp)} />
      <BarButton icon="react" word={say("react.short")} onPress={() => wishes.open(open === "react" ? null : "react")} />
      <BarButton icon="inTalk" word={people} label={count === 1 ? `${title} · ${people}` : undefined}
        words={[phone ? say("talk.count", { count: MOST_PEOPLE }) : title, say("talk.justYou")]} onPress={() => wishes.open(open === "talk" ? null : "talk")} /></>}
    <BarButton icon="leave" word={leave} kind="danger" onPress={() => wishes.leaveTalk()} />
  </div>;
}

/** Keep the secondary actions outside the fixed row measured by useBarFit. */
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

/** Mic, camera and share, who hears and sees me, and the next step. It keeps its place on every screen. */
export function OfficeBar() {
  const say = useWords(), { phone } = useRoom(), inTalk = useFrame((state) => state.talk !== null), mayShare = useFrame((state) => state.share !== null);
  if (phone) return <Bar name={say("bar.name")}><TalkTools /><AudienceLines /><DeviceButton device="mic" /><DeviceButton device="camera" />{mayShare ? <DeviceButton device="share" /> : <ChatButton />}<MeButton /></Bar>;
  return <Bar name={say("bar.name")}><MeButton /><DeviceButton device="mic" /><DeviceButton device="camera" /><DeviceButton device="share" /><AudienceLines /><Now />{inTalk && <TalkTools />}</Bar>;
}
