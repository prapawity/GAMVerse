import { useEffect, useMemo, useReducer, useState } from "react";
import type { ChatTransport } from "../social/chatTypes";
import { waveAnswer, type Wave } from "../social/waves";
import { NearbyMessageHistory, NudgeHistory, nudgeHistoryKey, receivedNudges, type NotificationMessage } from "./notificationHistory";
export const NOTIFICATION_REFRESH_MS = 15_000;
const browserStorage = () => {
    try {
        return window.localStorage;
    }
    catch {
        return null;
    }
};
/** Persistent personal nudge metadata and member-authorized message metadata. */
export function useNotificationHistory({ endpoint, officeId, me, room, waves, looking, messages }: {
    endpoint: string;
    officeId: string;
    me: string;
    room: ChatTransport | null;
    waves: readonly Wave[];
    looking: boolean;
    messages: readonly NotificationMessage[];
}) {
    const key = nudgeHistoryKey(officeId, me), [revision, refresh] = useReducer((revision: number) => revision + 1, 0);
    const nearby = useMemo(() => new NearbyMessageHistory(browserStorage(), key + ".nearby", officeId, Date.now()), [key, officeId]);
    const journal = useMemo(() => new NudgeHistory(browserStorage(), key, Date.now()), [key]);
    const [history, setHistory] = useState<{
        owner: string;
        messages: readonly NotificationMessage[];
        state: "loading" | "ready" | "failed";
    }>({ owner: key, messages: [], state: "loading" });
    useEffect(() => { if (nearby.remember(messages, Date.now()))
        refresh(); }, [nearby, messages]);
    useEffect(() => {
        if (journal.remember(receivedNudges(waves), Date.now()))
            refresh();
    }, [journal, waves]);
    useEffect(() => {
        if (!room)
            return;
        let sequence = 0;
        return room.onMessage("wave-status", (payload: unknown) => {
            const answer = waveAnswer(payload);
            if (!answer || answer.status === "not-here")
                return;
            const atMs = Date.now();
            journal.remember([{ id: "nudge:" + answer.status + ":" + atMs + ":" + (sequence++), atMs, direction: answer.status === "sent" ? "sent" : "queued", name: answer.name }], atMs);
            refresh();
        });
    }, [room, journal]);
    useEffect(() => {
        if (!looking)
            return;
        let active = true, loading = false;
        const controller = new AbortController();
        const load = async () => {
            if (loading)
                return;
            loading = true;
            try {
                const response = await fetch(endpoint + "/offices/" + officeId + "/chat/activity", { credentials: "include", cache: "no-store", signal: controller.signal });
                if (!response.ok)
                    throw response.status;
                {
                    const body = await response.json() as {
                        messages?: NotificationMessage[];
                    };
                    if (!Array.isArray(body.messages))
                        throw new TypeError();
                    if (active)
                        setHistory({ owner: key, messages: body.messages, state: "ready" });
                }
            }
            catch {
                if (active)
                    setHistory(previous => previous.owner === key && previous.state === "ready" ? previous : { owner: key, messages: [], state: "failed" });
            }
            loading = false;
        };
        void load();
        const timer = window.setInterval(() => void load(), NOTIFICATION_REFRESH_MS);
        return () => { active = false; controller.abort(); window.clearInterval(timer); };
    }, [endpoint, officeId, key, looking]);
    const period = Math.floor(Date.now() / NOTIFICATION_REFRESH_MS);
    const nudges = useMemo(() => journal.entries(Date.now()), [journal, revision, period]);
    const localMessages = useMemo(() => nearby.entries(Date.now()), [nearby, revision, period]);
    const combinedMessages = useMemo(() => [...(history.owner === key ? history.messages : []), ...localMessages], [history, key, localMessages]);
    return { messages: combinedMessages, nudges, state: history.owner === key ? history.state : "loading" as const };
}
