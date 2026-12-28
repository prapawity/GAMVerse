import assert from "node:assert/strict";
import type { ConversationSnapshot, MeetOfferSnapshot, MeetOfferError, PrivateZoneAccessSnapshot, PrivateZoneResult, PublicConversationsSnapshot } from "@gammyverse/shared";
import { observe, type Connection, type Office } from "./connection.js";

type Scenario = (name: string, run: (office: Office) => Promise<void>) => void;
const REQUEST_ID = "recording-request-0001";
const create = (line: Connection, target: Connection, kind = "join-me", requestId = "invite") => {
  line.send("meet-create", { requestId, kind, targetSessionId: target.id });
  return line.message<MeetOfferSnapshot>("meet-offers", value => value.requestId === requestId);
};
function recording(line: Connection, action: string, extra = {}) {
  line.send("meeting-recording-control", { action, zoneId: "studio", requestId: REQUEST_ID, ...extra });
}
async function room(office: Office) {
  const host = await office.join("recorder", { x: 12, z: 0 });
  const peer = await office.join("listener", { x: 12, z: 1 });
  await host.message<ConversationSnapshot>("conversation-snapshot", value => value.conversation?.kind === "meeting" && value.conversation.members.length === 2);
  return { host, peer };
}
export function conversationScenarios(scenario: Scenario) {
  scenario("meeting invitations stay between their parties and reject a bystander's action", async office => {
    const from = await office.join("meet_sender", { x: -13, z: 8 });
    const to = await office.join("meet_recipient", { x: -8, z: 8 });
    const other = await office.join("meet_other", { x: -6, z: 8 });
    const snapshot = await create(from, to);
    const offer = snapshot.offers[0]!;
    assert.deepEqual([offer.from.sessionId, offer.to.sessionId, offer.state, offer.revision], [from.id, to.id, "pending", 1]);
    other.send("meet-sync", {});
    assert.deepEqual((await other.message<MeetOfferSnapshot>("meet-offers")).offers, []);
    other.send("meet-action", { requestId: "stolen", offerId: offer.id, action: "accept", expectedRevision: 1 });
    assert.equal((await other.message<MeetOfferError>("meet-error", value => value.requestId === "stolen")).error, "This invitation belongs to somebody else.");
    from.send("meet-create", { requestId: "invite", kind: "join-me", targetSessionId: to.id });
    assert.equal((await from.message<MeetOfferSnapshot>("meet-offers", value => value.requestId === "invite")).offers[0]!.id, offer.id);
    from.send("meet-action", { requestId: "cancel", offerId: offer.id, action: "cancel", expectedRevision: 1 });
    assert.equal((await to.message<MeetOfferSnapshot>("meet-offers", value => value.offers.some(o => o.state === "cancelled"))).offers[0]!.revision, 2);
    to.send("meet-action", { requestId: "late", offerId: offer.id, action: "accept", expectedRevision: 1 });
    assert.equal((await to.message<MeetOfferError>("meet-error", value => value.requestId === "late")).error, "This invitation is no longer open.");
  });

  scenario("an accepted invitation walks the recipient and tells the caller when they arrive", async office => {
    const from = await office.join("waiting_caller", { x: -12, z: 8 });
    const to = await office.join("coming_guest", { x: -4, z: 8 });
    const offer = (await create(from, to)).offers[0]!;
    to.send("meet-action", { requestId: "accept", offerId: offer.id, action: "accept", expectedRevision: 1 });
    await from.message<{ offerId: string; kind: string }>("meet-notice", value => value.offerId === offer.id && value.kind === "coming");
    await from.message<{ offerId: string; kind: string }>("meet-notice", value => value.offerId === offer.id && value.kind === "here");
    const guest = to.person()!, caller = from.person()!;
    assert.ok(Math.hypot(guest.x - caller.x, guest.z - caller.z) < 3);
  });

  scenario("a prompt drop and return preserves the same party on a pending invitation", async office => {
    const from = await office.join("drop_inviter", { x: -12, z: 8 });
    const to = await office.join("drop_invitee", { x: -6, z: 8 });
    const offer = (await create(from, to)).offers[0]!;
    await from.dropAndReturn();
    from.send("meet-sync", {});
    const returned = await from.message<MeetOfferSnapshot>("meet-offers", value => value.offers.some(o => o.id === offer.id));
    assert.equal(returned.offers.find(o => o.id === offer.id)!.state, "pending");
    to.send("meet-action", { requestId: "after-return", offerId: offer.id, action: "decline", expectedRevision: 1 });
    assert.equal((await to.message<MeetOfferSnapshot>("meet-offers", value => value.requestId === "after-return")).offers.find(o => o.id === offer.id)!.state, "declined");
  });

  scenario("takeover and membership removal invalidate invitations without moving the recipient", async office => {
    const from = await office.join("replace_inviter", { x: -12, z: 8 });
    const to = await office.join("replace_invitee", { x: -6, z: 8 });
    const first = (await create(from, to)).offers[0]!;
    const next = await office.join("replace_inviter");
    assert.equal((await from.closed()).code, 4011);
    to.send("meet-action", { requestId: "after-takeover", offerId: first.id, action: "accept", expectedRevision: 1 });
    assert.equal((await to.message<MeetOfferError>("meet-error", value => value.requestId === "after-takeover")).error, "This invitation is no longer open.");
    const second = (await create(next, to, "join-me", "new-invite")).offers.find(offer => offer.state === "pending")!;
    await office.removeMember("replace_inviter");
    await to.message<MeetOfferSnapshot>("meet-offers", value => value.offers.some(o => o.id === second.id && o.state === "unavailable"));
    to.send("meet-action", { requestId: "after-removal", offerId: second.id, action: "accept", expectedRevision: 1 });
    assert.equal((await to.message<MeetOfferError>("meet-error", value => value.requestId === "after-removal")).error, "This invitation is no longer open.");
    assert.deepEqual([to.person()!.x, to.person()!.z], [-6, 8]);
  });

  scenario("meeting acceptance reserves a free room and walks both participants inside", async office => {
    const from = await office.join("meeting_inviter", { x: 8, z: 6 });
    const to = await office.join("meeting_invitee", { x: 6, z: 8 });
    const offer = (await create(from, to, "meet")).offers[0]!;
    to.send("meet-action", { requestId: "accept-room", offerId: offer.id, action: "accept", expectedRevision: 1 });
    await to.message<MeetOfferSnapshot>("meet-offers", value => value.requestId === "accept-room" && value.offers.some(o => o.state === "accepted"));
    const inside = (line: Connection) => observe("meeting participants enter reserved room", () => {
      const p = line.person();
      return p && p.x > 9 && p.x < 15 && Math.abs(p.z) < 3 ? p : undefined;
    });
    await Promise.all([inside(from), inside(to)]);
    const snapshot = await from.message<ConversationSnapshot>("conversation-snapshot", value => value.conversation?.kind === "meeting" && value.conversation.members.length === 2);
    assert.equal(snapshot.conversation!.mediaTarget.id, "studio");
  });

  scenario("recording requires consent and an outsider sees no recording or participant details", async office => {
    const { host, peer } = await room(office);
    const outsider = await office.join("outside_recording", { x: -12, z: 8 });
    recording(host, "request");
    assert.equal((await host.message<{ status: string }>("meeting-recording-state", value => value.status === "awaiting-consent")).status, "awaiting-consent");
    assert.equal((await peer.message<{ requestId: string }>("meeting-recording-consent-request")).requestId, REQUEST_ID);
    recording(outsider, "status");
    assert.deepEqual(await outsider.message("meeting-recording-state"), { zoneId: "studio", requestId: REQUEST_ID, status: "none" });
    recording(host, "started");
    assert.equal((await host.message<{ status: string }>("meeting-recording-state", value => value.status === "error")).status, "error");
    recording(peer, "consent", { accepted: true });
    await host.message<{ status: string }>("meeting-recording-state", value => value.status === "approved");
    recording(host, "started");
    assert.equal((await peer.message<{ status: string; participantCount: number }>("meeting-recording-state", value => value.status === "recording")).participantCount, 2);
    recording(host, "stop");
    await peer.message<{ status: string }>("meeting-recording-state", value => value.status === "stopped");
  });

  scenario("a new meeting participant cancels recording until everyone is asked again", async office => {
    const { host, peer } = await room(office);
    recording(host, "request");
    await peer.message("meeting-recording-consent-request");
    recording(peer, "consent", { accepted: true });
    await host.message<{ status: string }>("meeting-recording-state", value => value.status === "approved");
    recording(host, "started");
    await peer.message<{ status: string }>("meeting-recording-state", value => value.status === "recording");
    await office.join("new_recording_voice", { x: 13, z: 1 });
    assert.equal((await host.message<{ status: string; message: string }>("meeting-recording-state", value => value.status === "cancelled")).message,
      "Somebody new entered, so the recording ended. Ask everyone again to continue.");
    recording(host, "status");
    await host.message<{ status: string }>("meeting-recording-state", value => value.status === "none");
  });

  scenario("people inside and outside a locked meeting see the same avatar and media updates", async office => {
    const { host, peer } = await room(office);
    const outside = await office.join("near_door", { x: 8, z: 1 });
    host.send("zone-lock", { zoneId: "studio", locked: true });
    await outside.message<{ zoneIds: string[] }>("zone-locks", value => value.zoneIds.includes("studio"));
    const newcomer = await office.join("after_lock", { x: 7, z: 1 });
    host.send("media-activity", { microphone: true, camera: true, screenShare: true });
    host.send("input", { x: 0, z: 0, moveSeq: 7, facingYaw: 1.5 });
    for (const observer of [peer, outside, newcomer]) {
      const person = await observe("locked meeting avatar", () => {
        const p = observer.person(host.id);
        return p?.lastMoveSeq === 7 && p.rotation === 1.5 && p.microphoneEnabled && p.cameraEnabled && p.screenShareEnabled ? p : undefined;
      });
      assert.deepEqual([person.hasDetailedPosition, person.x, person.z, person.markerX, person.markerZ], [true, 12, 0, 12, 0]);
    }
  });

  scenario("locked room discovery omits the meeting and access snapshots hide other people's knocks", async office => {
    const host = await office.join("private_host", { x: 12, z: 0 });
    const guest = await office.join("private_knocker", { x: 8, z: 4 });
    const other = await office.join("private_bystander", { x: -12, z: 8 });
    host.send("private-zone-access-request", { zoneId: "studio", requestId: "read" });
    const unlocked = await host.message<PrivateZoneAccessSnapshot>("private-zone-access", value => value.capabilities.lock);
    host.send("private-zone-command", { action: "lock", requestId: "lock", zoneId: "studio", expectedRevision: unlocked.revision });
    assert.equal((await host.message<PrivateZoneResult>("private-zone-result", value => value.requestId === "lock")).ok, true);
    await other.message<{ zoneIds: string[] }>("zone-locks", value => value.zoneIds.includes("studio"));
    guest.send("private-zone-access-request", { zoneId: "studio", requestId: "knock-read" });
    const blocked = await guest.message<PrivateZoneAccessSnapshot>("private-zone-access", value => value.capabilities.knock);
    guest.send("private-zone-command", { action: "knock", requestId: "knock", zoneId: "studio", expectedRevision: blocked.revision });
    await guest.message<PrivateZoneResult>("private-zone-result", value => value.requestId === "knock");
    other.send("private-zone-access-request", { zoneId: "studio", requestId: "outsider" });
    const hidden = await other.message<PrivateZoneAccessSnapshot>("private-zone-access", value => value.locked);
    assert.equal(hidden.access, "blocked");
    assert.deepEqual(hidden.pendingKnocks, []);
    assert.deepEqual(hidden.revocableGuests, []);
    other.send("public-conversations-request", {});
    const publicRooms = await other.message<PublicConversationsSnapshot>("public-conversations", value => value.conversations.every(c => !c.participantNames.includes("private_host")));
    assert.ok(publicRooms.conversations.every(c => c.name !== "Studio"));
    other.send("meet-create", { requestId: "locked-invite", targetSessionId: host.id, kind: "join-me" });
    assert.equal((await other.message<MeetOfferError>("meet-error", value => value.requestId === "locked-invite")).error,
      "private_host's room is locked. You can send a message instead.");
  });
}
