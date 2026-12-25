import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CHAT_PAGE_SIZE } from "@gammyverse/shared";
import { playSocialNotificationSound } from "../../audio/notificationSounds";
import { returnToDraft, SentMessages, storedDrafts, type SendProblem, type SentMessage } from "./chatDrafts";
import type { ChatMessage, ChatTransport } from "./chatTypes";
import { chatPayload } from "./chatPresentation";
import { appendChatMessage, chatThreadKey } from "./socialState";
import { useChatThreads } from "./useChatThreads";

interface Options {
  /** null while there is no line. */ room: ChatTransport | null;
  endpoint: string; officeId: string; username: string;
  /** The conversation that is really read now. */ openThread: string | null;
  /** Messages of others make a sound. */ sound: boolean;
  onNearby(message: ChatMessage): void;
  onProblem(problem: SendProblem, thread: string): void;
}
export type HistoryState = "loading" | "failed" | "ready";

/** Every conversation of one office: live messages, the history, what is new, what is on its way, and what was typed and not sent. */
export function useOfficeChat({ room, endpoint, officeId, username, openThread, sound, onNearby, onProblem }: Options) {
  const [messages, setMessages] = useState<readonly ChatMessage[]>([]);
  const [opened, setOpened] = useState<readonly string[]>([]);
  const [history, setHistory] = useState<Readonly<Record<string, HistoryState>>>({});
  const [begun, setBegun] = useState<ReadonlySet<string>>(new Set());
  const [box] = useState(() => new SentMessages());
  const [waiting, setWaiting] = useState<readonly SentMessage[]>(box.waiting);
  const { summaries, unread, noteUnread } = useChatThreads({ endpoint, officeId, username, connection: room, messages, openThread });
  const latest = useRef({ sound, onNearby, onProblem });
  latest.current = { sound, onNearby, onProblem };

  /** What was typed, by conversation. It lies in this browser, so that a reload does not lose it. */
  const drafts = useMemo(() => {
    const store = storedDrafts(officeId, username);
    return { get: (thread: string) => store.read()[thread], set: (thread: string, text: string) => store.write(thread, text) };
  }, [officeId, username]);

  useEffect(() => {
    if (!room) return;
    const offMessage = room.onMessage("chat-message", (message: ChatMessage) => {
      box.arrived(message, username);
      setWaiting(box.waiting);
      setMessages((current) => appendChatMessage([...current], message));
      if (message.senderUsername !== username && noteUnread(chatThreadKey(message, username)) && latest.current.sound) playSocialNotificationSound("chat");
      if (message.scope === "nearby") latest.current.onNearby(message);
    });
    const offError = room.onMessage("chat-error", (answer: unknown) => {
      const refused = box.refused(answer);
      setWaiting(box.waiting);
      if (refused?.problem) latest.current.onProblem(refused.problem, refused.thread);
    });
    return () => {
      offMessage();
      offError();
      const [first] = box.lost();
      setWaiting(box.waiting);
      if (first) latest.current.onProblem("lineBroke", first.thread);
    };
  }, [room, username, noteUnread, box]);

  // On a dead line nothing comes back and nothing says so: after a while the person is told.
  useEffect(() => {
    const waitMs = box.overdueInMs(Date.now());
    if (waitMs === null) return;
    const timer = window.setTimeout(() => {
      const [first] = box.overdue(Date.now());
      setWaiting(box.waiting);
      if (first) latest.current.onProblem("noAnswer", first.thread);
    }, waitMs);
    return () => window.clearTimeout(timer);
  }, [waiting, box]);

  // Refused words are not lost with the page: they come back into the field of their conversation.
  useEffect(() => {
    const keep = () => {
      for (const { id, thread, text } of [...box.waiting]) {
        const { [thread]: kept } = returnToDraft({ [thread]: drafts.get(thread) ?? "" }, { thread, text });
        drafts.set(thread, kept ?? "");
        box.take(id);
      }
    };
    window.addEventListener("pagehide", keep);
    return () => { window.removeEventListener("pagehide", keep); keep(); };
  }, [box, drafts]);

  const loadHistory = useCallback(async (thread: string, before?: string, signal?: AbortSignal) => {
    if (thread === "nearby") return;
    const query = new URLSearchParams(thread.startsWith("dm:") ? { scope: "dm", with: thread.slice("dm:".length) } : { scope: "office" });
    if (before) query.set("before", before);
    setHistory((now) => now[thread] === "ready" ? now : { ...now, [thread]: "loading" });
    try {
      const response = await fetch(`${endpoint}/offices/${officeId}/chat?${query}`, { credentials: "include", signal });
      if (!response.ok) throw new Error("No history.");
      const { messages: found } = await response.json() as { messages: ChatMessage[] };
      if (signal?.aborted) return;
      setMessages((current) => found.reduce((all, message) => appendChatMessage(all, message), [...current]).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
      setHistory((now) => ({ ...now, [thread]: "ready" }));
      if (found.length < CHAT_PAGE_SIZE) setBegun((now) => new Set(now).add(thread));
    } catch {
      if (!signal?.aborted) setHistory((now) => now[thread] === "ready" ? now : { ...now, [thread]: "failed" });
    }
  }, [endpoint, officeId]);
  // The room is a trigger: after a lost line the newest messages are asked for again.
  useEffect(() => {
    if (!openThread) return;
    setOpened((now) => now.includes(openThread) ? now : [...now, openThread]);
    const abort = new AbortController();
    void loadHistory(openThread, undefined, abort.signal);
    return () => abort.abort();
  }, [openThread, room, loadHistory]);

  const send = useCallback((thread: string, text: string) => {
    if (!room) { drafts.set(thread, text); return; }
    box.sent({ thread, text }, Date.now());
    setWaiting(box.waiting);
    room.send("chat", chatPayload(thread, text));
  }, [room, box, drafts]);
  const sendAgain = useCallback((id: string) => {
    if (!room) return;
    const message = box.take(id);
    if (message) send(message.thread, message.text);
  }, [room, box, send]);
  const loadEarlier = useCallback((thread: string) => {
    void loadHistory(thread, messages.find((message) => chatThreadKey(message, username) === thread)?.id);
  }, [loadHistory, messages, username]);
  return { messages, opened, summaries, unread, history, begun, waiting, drafts, send, sendAgain, loadEarlier };
}
export type OfficeChat = ReturnType<typeof useOfficeChat>;
