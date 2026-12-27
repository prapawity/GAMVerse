import { CHAT_MAX_TEXT_CHARS } from "@gammyverse/shared";
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useShownSettings } from "../../settings/browserSettings";
import { shouldSendChatOnEnter } from "../social/chatPresentation";
import { useWords } from "../words/useWords";
import { Button, Face, Icon, ListRow, Pages, Panel, PERSON_STATE_WORDS, StateNote } from "../kit";
import { Badge } from "../kit/Badge";
import { chatRows, endOf, NEWEST, rowsUpTo, sightAfter, sightDown, sightUp, type RowSpan } from "./chatRows";
import { clock, daysBetween, dayWords, isSameDay } from "./clock";
import { useDrafts, useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import type { ChatEntry, ChatFile, ChatMessage, ChatTalk } from "./frameState";

export function ChatPanel() {
  const talk = useFrame((state) => state.chat.talk);
  return talk ? <OneChat key={talk.id} talk={talk} /> : <AllChats />;
}

const KIND_ICONS = { near: "talking", office: "office" } as const, KIND_WORDS = { near: "chat.nearMe", office: "chat.wholeOffice" } as const, KIND_HELP = { near: "chat.nearHelp", office: "chat.officeHelp" } as const;
/** The two chats for everybody are called in words, those with a person after the person. */
export const chatName = (chat: Pick<ChatEntry, "kind" | "name">, say: ReturnType<typeof useWords>): string => chat.kind === "person" ? chat.name : say(KIND_WORDS[chat.kind]);
export const ChatPicture = ({ chat }: { chat: Pick<ChatEntry, "kind" | "picture" | "state"> }) => chat.kind === "person" ? <Face picture={chat.picture} state={chat.state} /> : <span className="f-round"><Icon name={KIND_ICONS[chat.kind]} /></span>;

function AllChats() {
  const say = useWords(), wishes = useWishes(), list = useFrame((state) => state.chat.list), nowMs = useFrame((state) => state.nowMs), { language } = useShownSettings();
  const when = (atMs: number) => isSameDay(atMs, nowMs) ? clock(atMs) : daysBetween(atMs, nowMs) === 1 ? say("day.yesterday") : dayWords(atMs, language, "short");
  return <Panel title={say("chat.all")} onClose={() => wishes.open(null)} foot={<Button wide icon="add" word={say("chat.writeToSomeone")} onPress={() => wishes.open("people")} />}>
    {list.state !== "ready" ? <StateNote state={list.state} /> : list.items.length === 0 ? <StateNote state="empty" title={say("chat.noList")} text={say("chat.noListHelp")} />
      : <Pages>{list.items.map((chat) => <ListRow key={chat.id} picture={<ChatPicture chat={chat} />} name={chatName(chat, say)} sub={<span className="f-preview f-chat-preview">{chat.last ?? (chat.kind === "person" ? "" : say(KIND_HELP[chat.kind]))}</span>}
        after={<span className="f-after">{chat.lastMs !== undefined && <time>{when(chat.lastMs)}</time>}<Badge count={chat.unread} name={say("badge.messages", { count: chat.unread })} /></span>} onPress={() => wishes.openChat(chat.id)} />)}</Pages>}
  </Panel>;
}

function OneChat({ talk }: { talk: ChatTalk }) {
  const say = useWords(), wishes = useWishes(), { tight, low } = useRoom(), name = chatName(talk, say), narrow = tight || low;
  return <Panel title={narrow ? name : say("rail.chat")} before={<Button icon="back" word={say(tight ? "back" : "chat.all")} onPress={() => wishes.openChat(null)} />} foot={<Composer talk={talk} name={name} />} onClose={() => wishes.open(null)}>
    {!narrow && <div className="f-with"><ChatPicture chat={talk} /><span className="f-grow"><strong>{name}</strong><span>{talk.kind !== "person" ? say(KIND_HELP[talk.kind]) : [talk.job, talk.state && say(PERSON_STATE_WORDS[talk.state])].filter(Boolean).join(" · ")}</span></span></div>}
    {talk.messages.state !== "ready" ? <StateNote state={talk.messages.state} onTryAgain={() => wishes.loadEarlier(talk.id)} /> : talk.messages.items.length === 0 ? <StateNote state="empty" title={say("chat.none")} /> : <Messages talk={talk} messages={talk.messages.items} />}
  </Panel>;
}

/** Whole messages, the newest at the bottom. No scrollbar: "Earlier" and "Newest" turn the page, and what one reads stays where it is. */
function Messages({ talk, messages }: { talk: ChatTalk; messages: readonly ChatMessage[] }) {
  const say = useWords();
  const wishes = useWishes();
  const { language } = useShownSettings();
  const nowMs = useFrame((state) => state.nowMs);
  const rows = useMemo(() => chatRows(messages), [messages]);
  const list = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState("");
  const [shown, setShown] = useState<RowSpan>({ from: 0, to: rows.length });
  const [before, setSight] = useState(NEWEST);
  const sight = sightAfter(before, messages, rows);
  if (sight !== before) setSight(sight);
  const to = endOf(sight, rows);

  useLayoutEffect(() => {
    const box = list.current!;
    const watch = new ResizeObserver(() => setRoom(`${box.clientWidth}x${box.clientHeight}`));
    watch.observe(box);
    return () => watch.disconnect();
  }, []);
  // Measured with every row shown, before the browser paints.
  useLayoutEffect(() => {
    const box = list.current!, all = [...box.children] as HTMLElement[];
    for (const row of all) row.hidden = false;
    const next = rowsUpTo(all.map((row) => row.offsetHeight), to, box.clientHeight, Number.parseFloat(getComputedStyle(box).rowGap) || 0);
    all.forEach((row, at) => { row.hidden = at < next.from || at >= next.to; });
    // A message that is taller than the room is read from its end, like the rest.
    box.scrollTop = box.scrollHeight;
    setShown((now) => now.from === next.from && now.to === next.to ? now : next);
  }, [rows, to, room, language]);

  const earlier = () => { if (shown.from === 0) wishes.loadEarlier(talk.id); setSight(sightUp(sight, rows, shown)); };
  const atNewest = shown.to === rows.length;
  const dayName = (atMs: number) => isSameDay(atMs, nowMs) ? say("rooms.today") : daysBetween(atMs, nowMs) === 1 ? say("day.yesterday") : dayWords(atMs, language);
  return <>
    {(shown.from > 0 || !atNewest || talk.hasEarlier) && <div className="f-turn">
      <Button icon="up" word={say("chat.earlier")} stopped={shown.from === 0 && !talk.hasEarlier} onPress={earlier} />
      <Button icon="down" word={say(sight.news ? "chat.newCame" : "chat.newest")} words={[say("chat.newCame"), say("chat.newest")]} stopped={atNewest} onPress={() => setSight(sightDown(sight))} />
      <span className="k-heard-only" role="status">{sight.news && say("chat.newCame")}</span>
    </div>}
    <div ref={list} className="f-lines" role="log" aria-label={say("chat.message")}>
      {rows.map((row) => row.kind === "message" ? <Message key={row.id} message={row.message} />
        : row.kind === "file" ? <File key={row.id} file={row.file} mine={row.mine} />
        : <p key={row.id} className={`f-day${row.kind === "new" ? " is-new" : ""}`}>{row.kind === "new" ? say("chat.new") : dayName(row.atMs)}</p>)}
    </div>
  </>;
}

const ICON_OF = { file: "sheet", link: "link" } as const;
function Message({ message }: { message: ChatMessage }) {
  const say = useWords(), wishes = useWishes(), way = message.way ?? "sent";
  return <article className={`f-message${message.mine ? " is-mine" : ""}`}>
    {!message.mine && <><Face picture={message.picture} /><p className="f-from"><strong>{message.name}</strong><time>{clock(message.atMs)}</time></p></>}
    {message.text && <p className="f-say">{message.text}</p>}
    {message.mine && (way === "failed" ? <div className="f-not-sent"><Icon name="warn" />{say("chat.notSent")}<Button icon="turn" word={say("tryAgain")} onPress={() => wishes.sendAgain(message.id)} /></div>
      : <p className="f-from"><time>{clock(message.atMs)}</time>{way !== "sending" && <Icon name="tick" />}{way === "sending" ? say("chat.sending") : say(way === "read" ? "chat.read" : "chat.sent")}</p>)}
  </article>;
}

function File({ file, mine }: { file: ChatFile; mine: boolean }) {
  const say = useWords();
  return <div className={`f-file${mine ? " is-mine" : ""}`}><Icon name={ICON_OF[file.kind]} size="m" /><span className="f-grow"><strong>{file.name}</strong><span>{file.about}</span></span><a className="k-btn is-quiet" href={file.url} target="_blank" rel="noreferrer">{say("chat.open")}</a></div>;
}

function Composer({ talk, name }: { talk: ChatTalk; name: string }) {
  const say = useWords(), wishes = useWishes(), drafts = useDrafts(), main = useMainPlace(), [text, setText] = useState(drafts.get(talk.id) ?? ""), mayAttach = useFrame((state) => state.chat.mayAttach), offline = useFrame((state) => state.line.state === "lost"), field = useRef<HTMLTextAreaElement>(null);
  const write = (words: string) => { setText(words); drafts.set(talk.id, words); };
  const over = text.trim().length - CHAT_MAX_TEXT_CHARS;
  const send = () => { if (!text.trim() || offline || over > 0) { field.current?.focus(); return; } wishes.send(talk.id, text.trim()); write(""); field.current?.focus(); };
  // In Thai the Enter key can also finish a suggestion of the keyboard.
  const onKeyDown = (event: KeyboardEvent) => { if (shouldSendChatOnEnter(event.key, event.shiftKey, event.nativeEvent.isComposing, event.keyCode)) { event.preventDefault(); send(); } };
  return <div className="f-write">
    {mayAttach && <Button icon="attach" word={say("chat.attach")} onPress={() => wishes.attach(talk.id)} />}
    <div className="k-field"><textarea ref={field} rows={1} data-first-focus value={text} placeholder={talk.kind === "person" ? say("people.writeTo", { name }) : say("chat.writeHere")} aria-label={say("chat.message")} onChange={(event) => write(event.target.value)} onKeyDown={onKeyDown} /></div>
    <Button kind={main === "panel" ? "main" : "quiet"} icon="send" word={say("chat.send")} why={offline ? say("line.lostShort") : over > 0 ? say("chat.tooLong", { count: over }) : undefined} onPress={send} />
  </div>;
}
