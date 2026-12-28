import type { MissedEntry } from "../frame/frameState";
import type { ChatMessage } from "../social/chatTypes";
import type { Wave } from "../social/waves";
import type { Say } from "../words/words";
export const NOTIFICATION_KEEP_MS = 24 * 60 * 60 * 1000;
export const NUDGE_HISTORY_MAX_ITEMS = 500;
export type NotificationMessage = Pick<ChatMessage, "id" | "officeId" | "scope" | "senderUsername" | "recipientUsername" | "createdAt">;
export type NudgeRecord = {
    id: string;
    atMs: number;
    direction: "received" | "sent" | "queued";
    name: string;
    person?: string;
};
type Place = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** Only nudge metadata is stored here. Message text is never written to browser storage. */
export class NudgeHistory {
    private records: NudgeRecord[];
    constructor(private readonly place: Place | null, private readonly key: string, nowMs: number) {
        try {
            this.records = this.read(JSON.parse(place?.getItem(key) ?? "[]"), nowMs);
        }
        catch {
            this.records = [];
        }
    }
    private read(value: unknown, nowMs: number): NudgeRecord[] {
        return Array.isArray(value) ? value.filter((item): item is NudgeRecord => typeof item === "object" && item !== null && typeof item.id === "string" && Number.isFinite(item.atMs)
            && item.atMs <= nowMs && item.atMs >= nowMs - NOTIFICATION_KEEP_MS && ["received", "sent", "queued"].includes(item.direction)
            && typeof item.name === "string" && item.name.length <= 128 && (item.person === undefined || typeof item.person === "string"))
            .slice(-NUDGE_HISTORY_MAX_ITEMS).map(({ id, atMs, direction, name, person }) => ({ id, atMs, direction, name, ...(person ? { person } : {}) })) : [];
    }
    entries(nowMs: number): readonly NudgeRecord[] { return this.read(this.records, nowMs); }
    remember(records: readonly NudgeRecord[], nowMs: number): boolean {
        const known = new Map(this.entries(nowMs).map(item => [item.id, item]));
        let changed = false;
        for (const item of this.read(records, nowMs))
            if (!known.has(item.id)) {
                known.set(item.id, item);
                changed = true;
            }
        this.records = [...known.values()].sort((a, b) => a.atMs - b.atMs).slice(-NUDGE_HISTORY_MAX_ITEMS);
        try {
            if (this.records.length)
                this.place?.setItem(this.key, JSON.stringify(this.records));
            else
                this.place?.removeItem(this.key);
        }
        catch { /* The in-memory log remains usable. */ }
        return changed;
    }
}
export const nudgeHistoryKey = (office: string, username: string) => "gamverse.notifications.nudges." + encodeURIComponent(office) + "." + encodeURIComponent(username);
export const receivedNudges = (waves: readonly Wave[]): NudgeRecord[] => waves.map(wave => ({ id: "nudge:received:" + wave.senderUsername + ":" + wave.at, atMs: wave.at, direction: "received", name: wave.senderName, person: wave.senderUsername }));
/** Keep private metadata in the current user's feed, never in the office activity log. */
export function messageNotifications(messages: readonly NotificationMessage[], officeId: string, me: string, nowMs: number, nameOf: (username: string) => string, say: Say): MissedEntry[] {
    const unique = new Map<string, MissedEntry>();
    for (const message of messages) {
        const atMs = Date.parse(message.createdAt);
        if (message.officeId !== officeId || !Number.isFinite(atMs) || atMs > nowMs || atMs < nowMs - NOTIFICATION_KEEP_MS)
            continue;
        const mine = message.senderUsername === me;
        if (message.scope === "dm" && !(mine || message.recipientUsername === me))
            continue;
        if (!["dm", "office", "nearby"].includes(message.scope))
            continue;
        const peer = mine ? message.recipientUsername : message.senderUsername;
        if (message.scope === "dm" && !peer)
            continue;
        const chat = message.scope === "dm" ? "dm:" + peer : message.scope;
        const name = nameOf(peer ?? message.senderUsername);
        const text = message.scope === "dm" ? say(mine ? "activities.messageSent" : "activities.messageReceived", { name })
            : mine ? say("activities.publicMessageSent") : say("activities.publicMessageReceived", { name: nameOf(message.senderUsername) });
        unique.set("message:" + message.id, { id: "message:" + message.id, atMs, text, chat, sub: message.scope !== "dm" ? say(message.scope === "nearby" ? "chat.nearMe" : "chat.wholeOffice") : undefined, icon: "letter" });
    }
    return [...unique.values()];
}
export function nudgeNotifications(records: readonly NudgeRecord[], say: Say): MissedEntry[] {
    return records.map(record => ({ id: record.id, atMs: record.atMs, text: say(record.direction === "received" ? "activities.nudgeReceived" : record.direction === "sent" ? "activities.nudgeSent" : "activities.nudgeQueued", { name: record.name }), person: record.person, icon: "wave" }));
}
export function mergeNotifications(...lists: readonly (readonly MissedEntry[])[]): MissedEntry[] {
    return [...new Map(lists.flat().map(item => [item.id, item])).values()].sort((a, b) => b.atMs - a.atMs);
}
/** Nearby messages are ephemeral on the server. Retain only their routing metadata on this device. */
export class NearbyMessageHistory {
    private messages: NotificationMessage[] = [];
    constructor(private readonly place: Place | null, private readonly key: string, private readonly officeId: string, nowMs: number) {
        try {
            this.messages = this.valid(JSON.parse(place?.getItem(key) ?? "[]"), nowMs);
        }
        catch {
            this.messages = [];
        }
    }
    private valid(value: unknown, nowMs: number): NotificationMessage[] {
        if (!Array.isArray(value))
            return [];
        return value.filter((message): message is NotificationMessage => message !== null && typeof message === "object"
            && typeof message.id === "string" && message.officeId === this.officeId && message.scope === "nearby"
            && typeof message.senderUsername === "string" && typeof message.createdAt === "string"
            && Date.parse(message.createdAt) <= nowMs && Date.parse(message.createdAt) >= nowMs - NOTIFICATION_KEEP_MS)
            .slice(-NUDGE_HISTORY_MAX_ITEMS).map(({ id, officeId, senderUsername, createdAt }) => ({ id, officeId, scope: "nearby", senderUsername, createdAt }));
    }
    entries(nowMs: number): readonly NotificationMessage[] { return this.valid(this.messages, nowMs); }
    remember(messages: readonly NotificationMessage[], nowMs: number): boolean {
        const known = new Map(this.entries(nowMs).map(message => [message.id, message]));
        let changed = false;
        for (const message of this.valid(messages, nowMs))
            if (!known.has(message.id)) {
                known.set(message.id, message);
                changed = true;
            }
        if (!changed)
            return false;
        this.messages = [...known.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-NUDGE_HISTORY_MAX_ITEMS);
        try {
            this.place?.setItem(this.key, JSON.stringify(this.messages));
        }
        catch { /* Metadata remains available for the current session. */ }
        return true;
    }
}
