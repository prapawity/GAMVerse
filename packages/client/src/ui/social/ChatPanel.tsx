import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { appendChatMessage, chatThreadKey } from "./socialState";
import { ChatPanelView } from "./ChatPanelView";
import { ChatOutbox, returnToDraft, refusalText, storedDrafts, takeFromDraft, withDraft, type UnsentMessage } from "./chatDrafts";
import { useWords } from "../words/useWords";
import { chatThreadLabel, chatThreads } from "./chatPresentation";
import { useChatThreads } from "./useChatThreads";
import type { ChatMessage, ChatTransport } from "./chatTypes";
import { playSocialNotificationSound } from "../../audio/notificationSounds";

export type { ChatMessage, ChatTransport } from "./chatTypes";

interface ChatPanelProps {
  room: ChatTransport | null;
  endpoint: string;
  officeId: string;
  username: string;
  target: string | null;
  targetRevision?: number;
  visible: boolean;
  container: HTMLElement | null;
  onUnread(count: number): void;
  onNearby(message: ChatMessage): void;
}
const CHAT_HISTORY_ERROR_LABEL = "Could not load chat history.";

export function ChatPanel({
  room,
  endpoint,
  officeId,
  username,
  target,
  targetRevision = 0,
  visible,
  container,
  onUnread,
  onNearby,
}: ChatPanelProps) {
  const [thread, setThread] = useState("nearby");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [dmUsername, setDmUsername] = useState("");
  const [openedThreads, setOpenedThreads] = useState<string[]>([]);
  const [drafts, setDrafts] = useState(() => storedDrafts(officeId, username).read());
  const outboxRef = useRef(new ChatOutbox());
  const text = drafts[thread] ?? "";
  const setText = (next: string) => {
    storedDrafts(officeId, username).write(thread, next);
    setDrafts((current) => withDraft(current, thread, next));
  };
  const [error, setError] = useState<string | null>(null);
  /** Why a message is not out. Loading old messages does not take this sentence away. */
  const [sendProblem, setSendProblem] = useState<string | null>(null);
  const { summaries, unread, noteUnread } = useChatThreads({ endpoint, officeId, username, connection: room, messages, openThread: visible ? thread : null });
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  const say = useWords(), sayRef = useRef(say);
  sayRef.current = say;
  const changeDraft = useCallback((message: UnsentMessage, change: typeof returnToDraft) => {
    draftsRef.current = change(draftsRef.current, message);
    storedDrafts(officeId, username).write(message.thread, draftsRef.current[message.thread] ?? "");
    setDrafts(draftsRef.current);
  }, [officeId, username]);
  const giveBack = useCallback((message: UnsentMessage) => changeDraft(message, returnToDraft), [changeDraft]);
  useEffect(() => setDrafts(storedDrafts(officeId, username).read()), [officeId, username]);
  const threadRef = useRef(thread);
  threadRef.current = thread;
  const summariesRef = useRef(summaries);
  summariesRef.current = summaries;
  const officeRef = useRef(officeId);
  officeRef.current = officeId;
  const selectThread = useCallback((nextThread: string) => {
    setThread(nextThread);
    setSendProblem(null);
    setOpenedThreads((current) => [...new Set([...current, nextThread])]);
  }, []);
  useEffect(() => {
    if (target) selectThread(`dm:${target}`);
  }, [target, targetRevision, selectThread]);
  useEffect(() => {
    onUnread(Object.values(unread).reduce((sum, count) => sum + count, 0));
  }, [unread, onUnread]);
  useEffect(() => {
    setMessages([]);
    if (!room) return;
    const removeMessage = room.onMessage(
      "chat-message",
      (message: ChatMessage) => {
        const givenBack = outboxRef.current.arrived(message, username);
        if (givenBack) { changeDraft(givenBack, takeFromDraft); setSendProblem(null); }
        setMessages((current) => appendChatMessage(current, message));
        const key = chatThreadKey(message, username);
        if (message.senderUsername !== username && noteUnread(key)) playSocialNotificationSound("chat");
        if (message.scope === "nearby") onNearby(message);
      },
    );
    const removeError = room.onMessage(
      "chat-error",
      (answer: unknown) => {
        const unsent = outboxRef.current.refused(answer);
        if (unsent) giveBack(unsent);
        setSendProblem(refusalText(answer, unsent, threadRef.current, unsent ? chatThreadLabel(unsent.thread, summariesRef.current) : ""));
      },
    );
    return () => {
      removeMessage();
      removeError();
      const unsent = outboxRef.current.lost();
      unsent.forEach(giveBack);
      if (unsent.length) setSendProblem(sayRef.current("chat.noAnswer"));
    };
  }, [room, officeId, username, onNearby, noteUnread, giveBack, changeDraft]);
  const threadMessages = messages.filter(
    (message) => chatThreadKey(message, username) === thread,
  );
  const loadHistory = useCallback(async (before?: string, signal?: AbortSignal) => {
    if (thread === "nearby") return;
    const requestedOfficeId = officeId;
    const query = new URLSearchParams({
      scope: thread.startsWith("dm:") ? "dm" : "office",
    });
    if (thread.startsWith("dm:")) query.set("with", thread.slice("dm:".length));
    if (before) query.set("before", before);
    try {
      const response = await fetch(
        `${endpoint}/offices/${officeId}/chat?${query}`,
        { credentials: "include", signal },
      );
      if (!response.ok) throw new Error(CHAT_HISTORY_ERROR_LABEL);
      const result = (await response.json()) as { messages: ChatMessage[] };
      if (signal?.aborted || officeRef.current !== requestedOfficeId) return;
      setMessages((current) =>
        result.messages
          .reduce((all, message) => appendChatMessage(all, message), current)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      );
      setError(null);
    } catch {
      if (!signal?.aborted && officeRef.current === requestedOfficeId)
        setError(CHAT_HISTORY_ERROR_LABEL);
    }
  }, [thread, officeId, endpoint]);
  // `room` is intentionally a trigger: history reloads after a reconnect.
  useEffect(() => {
    const abort = new AbortController();
    void loadHistory(undefined, abort.signal);
    return () => abort.abort();
  }, [loadHistory, room]);
  if (!visible || !container) return null;
  return createPortal(
    <ChatPanelView
      thread={thread}
      threads={chatThreads(messages, username, openedThreads, summaries)}
      summaries={summaries}
      username={username}
      unread={unread}
      messages={threadMessages}
      text={text}
      dmUsername={dmUsername}
      error={sendProblem ?? error}
      connected={Boolean(room)}
      onText={setText}
      onDmUsername={setDmUsername}
      onThread={selectThread}
      onEarlier={() => void loadHistory(threadMessages[0]?.id)}
      onSend={() => {
        if (!text.trim() || !room) return;
        outboxRef.current.sent({ thread, text }, (message) => { giveBack(message); setSendProblem(sayRef.current("chat.noAnswer")); });
        setSendProblem(null);
        room.send("chat", {
          scope: thread.startsWith("dm:") ? "dm" : thread,
          text,
          ...(thread.startsWith("dm:")
            ? { targetUsername: thread.slice("dm:".length) }
            : {}),
        });
        setText("");
      }}
    />,
    container,
  );
}
