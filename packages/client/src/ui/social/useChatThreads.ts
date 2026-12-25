import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatReadUpdate, ChatThreadSummary } from "@gammyverse/shared";
import type { ChatMessage } from "./chatTypes";
import { addUnread, clearUnread, mergeUnread, readUpdate, type UnreadCounts } from "./chatUnread";

/** Long enough that passing by a conversation does not mark it as read. */
const READ_DELAY_MS = 600;
/** With 100 people in the office chat, telling the server after every single message would be 100 requests each. */
const READ_INTERVAL_MS = 10_000;

interface Options {
  endpoint: string;
  officeId: string;
  username: string;
  /** Changes on every join and reconnect; null while away. */
  connection: unknown;
  messages: readonly ChatMessage[];
  /** The conversation in the open chat panel, or null when the panel is closed. */
  openThread: string | null;
}

function usePageVisible() {
  const [visible, setVisible] = useState(() => document.visibilityState === "visible");
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return visible;
}

/** Conversations and unread messages from the server, kept up to date with live messages, and what the person has read. */
export function useChatThreads({ endpoint, officeId, username, connection, messages, openThread }: Options) {
  const [summaries, setSummaries] = useState<ChatThreadSummary[]>([]);
  const [unread, setUnread] = useState<UnreadCounts>({});
  const reading = usePageVisible() ? openThread : null;
  const latest = useRef({ messages, reading });
  latest.current = { messages, reading };
  const sent = useRef(new Map<string, string>());

  useEffect(() => { setSummaries([]); setUnread({}); sent.current.clear(); }, [endpoint, officeId, username]);
  useEffect(() => {
    if (!connection) return;
    const abort = new AbortController();
    void fetch(`${endpoint}/offices/${officeId}/chat/threads`, { credentials: "include", cache: "no-store", signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const { threads } = await response.json() as { threads: ChatThreadSummary[] };
        if (abort.signal.aborted) return;
        setSummaries(threads);
        setUnread((counts) => mergeUnread(counts, threads, latest.current.messages, username, latest.current.reading));
      }).catch(() => { /* Live messages still count; the next connection asks again. */ });
    return () => abort.abort();
  }, [connection, endpoint, officeId, username]);
  useEffect(() => { if (reading) setUnread((counts) => clearUnread(counts, reading)); }, [reading]);
  // Tells the server soon after a conversation is opened, then every few seconds while messages come in, and at once
  // when the person looks away.
  const pending = useRef<ChatReadUpdate | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const lastSentAt = useRef(0);
  const sendRead = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const update = pending.current;
    pending.current = null;
    if (!update) return;
    lastSentAt.current = Date.now();
    void fetch(`${endpoint}/offices/${officeId}/chat/read`, { method: "POST", credentials: "include", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(update) })
      .then((response) => { if (response.ok) sent.current.set(update.thread, update.lastReadId); }, () => { /* Sent again with the next message or visit. */ });
  }, [endpoint, officeId]);
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = Date.now();
    return () => { if (Date.now() - openedAt.current >= READ_DELAY_MS) sendRead(); else { window.clearTimeout(timer.current); timer.current = undefined; pending.current = null; } };
  }, [reading, sendRead]);
  useEffect(() => {
    if (!reading || !connection) return;
    pending.current = readUpdate(reading, messages, username, sent.current);
    if (!pending.current || timer.current !== undefined) return;
    const sinceLast = Date.now() - lastSentAt.current, sameVisit = lastSentAt.current > openedAt.current;
    timer.current = window.setTimeout(sendRead, sameVisit ? Math.max(READ_DELAY_MS, READ_INTERVAL_MS - sinceLast) : READ_DELAY_MS);
  }, [reading, connection, messages, username, sendRead]);

  const noteUnread = useCallback((thread: string) => {
    if (latest.current.reading === thread) return false;
    setUnread((counts) => addUnread(counts, thread));
    return true;
  }, []);
  return { summaries, unread, noteUnread };
}
