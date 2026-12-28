import assert from "node:assert/strict";
import test from "node:test";
import { sayer } from "../words/words";
import { mergeNotifications, messageNotifications, NearbyMessageHistory, NudgeHistory, nudgeHistoryKey, nudgeNotifications, NOTIFICATION_KEEP_MS, NUDGE_HISTORY_MAX_ITEMS, type NotificationMessage } from "./notificationHistory";
const NOW = Date.parse("2026-12-28T10:00:00Z"), say = sayer("en");
const message = (id: string, part: Partial<NotificationMessage> = {}): NotificationMessage => ({ id, officeId: "office-a", scope: "dm", senderUsername: "ann", recipientUsername: "me", createdAt: new Date(NOW - 1000).toISOString(), ...part });
const feed = (messages: NotificationMessage[]) => messageNotifications(messages, "office-a", "me", NOW, username => username, say);
function storage() {
    const values = new Map<string, string>();
    return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, removeItem: (key: string) => { values.delete(key); }, values };
}
test("sent and received message metadata routes to the authorized conversation and deduplicates IDs", () => {
    const received = message("received"), sent = message("sent", { senderUsername: "me", recipientUsername: "bob" });
    const result = feed([received, sent, received, message("public", { scope: "office", recipientUsername: undefined }), message("near", { scope: "nearby", recipientUsername: undefined })]);
    assert.equal(result.length, 4);
    assert.deepEqual(result.map(item => item.chat), ["dm:ann", "dm:bob", "office", "nearby"]);
    assert.match(result[0].text, /received from ann/);
    assert.match(result[1].text, /sent to bob/);
});
test("private notifications exclude other participants, other offices, expired and invalid metadata", () => {
    assert.deepEqual(feed([
        message("foreign-dm", { senderUsername: "ann", recipientUsername: "bob" }),
        message("foreign-office", { officeId: "office-b" }),
        message("old", { createdAt: new Date(NOW - NOTIFICATION_KEEP_MS - 1).toISOString() }),
        message("future", { createdAt: new Date(NOW + 1).toISOString() }),
        message("bad", { createdAt: "invalid" }),
    ]), []);
    assert.equal(feed([message("boundary", { createdAt: new Date(NOW - NOTIFICATION_KEEP_MS).toISOString() })]).length, 1);
});
test("nudge metadata survives reload for24h without persisting message text or leaking scopes", () => {
    const place = storage(), key = nudgeHistoryKey("office-a", "me");
    const history = new NudgeHistory(place, key, NOW);
    const received = { id: "nudge-1", atMs: NOW - 1000, direction: "received" as const, name: "Ann", person: "ann", text: "secret body" };
    assert.equal(history.remember([received], NOW), true);
    assert.equal(history.remember([received], NOW), false);
    assert.equal(place.getItem(key)?.includes("secret body"), false);
    const reloaded = new NudgeHistory(place, key, NOW);
    assert.equal(reloaded.entries(NOW).length, 1);
    assert.equal(reloaded.entries(NOW + NOTIFICATION_KEEP_MS).length, 0);
    assert.deepEqual(new NudgeHistory(place, nudgeHistoryKey("office-b", "me"), NOW).entries(NOW), []);
    assert.deepEqual(new NudgeHistory(place, nudgeHistoryKey("office-a", "bob"), NOW).entries(NOW), []);
});
test("personal notification merge preserves distinct messages and nudges in timestamp order", () => {
    const messages = feed([message("one")]);
    const nudges = nudgeNotifications([{ id: "nudge", atMs: NOW, direction: "sent", name: "Ann" }], say);
    const merged = mergeNotifications(messages, nudges, messages);
    assert.deepEqual(merged.map(item => item.id), ["nudge", "message:one"]);
});
test("nudge journal stays bounded and invalid stored entries are discarded", () => {
    const place = storage(), key = nudgeHistoryKey("office", "me");
    place.setItem(key, JSON.stringify([{ id: "bad", atMs: NOW, name: "Ann", direction: "unknown" }]));
    const history = new NudgeHistory(place, key, NOW);
    assert.deepEqual(history.entries(NOW), []);
    history.remember(Array.from({ length: 600 }, (_, i) => ({ id: String(i), atMs: NOW - 600 + i, direction: "sent" as const, name: "Ann" })), NOW);
    assert.equal(history.entries(NOW).length, NUDGE_HISTORY_MAX_ITEMS);
});
test("nearby metadata survives reload without copying content or another scope", () => {
    const place = storage(), key = "my-nearby";
    const journal = new NearbyMessageHistory(place, key, "office-a", NOW);
    const nearby = { ...message("nearby", { scope: "nearby", recipientUsername: undefined }), text: "private text not retained" };
    assert.equal(journal.remember([nearby, message("dm"), message("foreign", { scope: "nearby", officeId: "other" })], NOW), true);
    assert.equal(place.getItem(key)?.includes("private text not retained"), false);
    const reloaded = new NearbyMessageHistory(place, key, "office-a", NOW);
    assert.deepEqual(reloaded.entries(NOW).map(message => message.id), ["nearby"]);
    assert.deepEqual(reloaded.entries(NOW + NOTIFICATION_KEEP_MS), []);
});
