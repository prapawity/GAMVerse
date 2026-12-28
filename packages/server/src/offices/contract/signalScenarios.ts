import assert from "node:assert/strict";
import type { JourneyStatus } from "@gammyverse/shared";
import { observe, type Connection, type Office, type Person } from "./connection.js";
type Scenario = (name: string, run: (office: Office) => Promise<void>) => void;
function person(line: Connection, label: string, accept: (value: Person) => boolean, id = line.id) {
  return observe(label, () => { const value = line.person(id); return value && accept(value) ? value : undefined; });
}
export function signalCases(scenario: Scenario) {
  scenario("live character pet nickname weapon and gestures reach another unchanged client", async office => {
    const alice = await office.join("signal_alice", { x: -10, z: 10 });
    const bob = await office.join("signal_bob", { x: -9, z: 10 });
    alice.send("character", "character-male-b");
    alice.send("pet", "animal-cat");
    alice.send("weapon-equip", "weapon-bow");
    await office.setNickname("signal_alice", "New name");
    alice.send("nickname", null);
    await person(bob, "live profile", p => p.displayName === "New name" && p.characterId === "character-male-b" && p.petId === "animal-cat" && p.weaponId === "weapon-bow", alice.id);
    alice.send("gesture", { id: "read" });
    alice.send("thing", { id: "coffee" });
    await person(bob, "gesture and thing", p => p.gestureId === "read" && p.gestureStartedAtMs > 0 && p.handThingId === "coffee", alice.id);
    alice.send("input", { x: 1, z: 0 });
    await person(bob, "walking clears looping gesture", p => p.gestureId === "" && p.handThingId === "coffee", alice.id);
    alice.send("input", { x: 0, z: 0 });
    alice.send("hand-raise", { raised: true });
    await person(bob, "hand raised", p => p.handRaised, alice.id);
    alice.send("hand-raise", { raised: false });
    await person(bob, "hand lowered", p => !p.handRaised, alice.id);
    alice.send("dance", { toggle: true });
    await person(bob, "dance on", p => p.dancing, alice.id);
    alice.send("input", { x: 1, z: 0 });
    await person(bob, "movement stops dance", p => !p.dancing, alice.id);
    alice.send("input", { x: 0, z: 0 });
  });
  scenario("live status starts and cancels a restroom walk without reconnecting", async office => {
    const walker = await office.join("restroom_walker", { x: -20, z: 21 });
    const requestId = "walk-to-restroom";
    walker.send("user-status", { status: "toilet", requestId: "start-break" });
    await walker.message<{ requestId: string }>("user-status", p => p.requestId === "start-break");
    walker.send("auto-move-to-restroom", { requestId });
    const started = await walker.message<JourneyStatus>("auto-move-status", p => p.requestId === requestId);
    assert.equal(started.status, "started");
    await person(walker, "walk far enough to send the next status", p => p.z < 17);
    walker.send("user-status", { status: "available", requestId: "end-break" });
    await walker.message<{ requestId: string }>("user-status", p => p.requestId === "end-break");
    const ended = await walker.message<JourneyStatus>("auto-move-status", p => p.requestId === requestId && p.status !== "started");
    assert.deepEqual([ended.aim, ended.status], ["restroom", "cancelled"]);
    walker.send("auto-move-to-restroom", { requestId: "no-break" });
    const denied = await walker.message<JourneyStatus>("auto-move-status", p => p.requestId === "no-break");
    assert.deepEqual([denied.status, denied.reason], ["unreachable", "no-way"]);
  });
  scenario("availability persists through return and takeover and expires custom text only", async office => {
    const alice = await office.join("status_alice");
    const bob = await office.join("status_bob");
    const command = { status: "toilet", customStatus: { text: "On break", emoji: "☕", expiresAtMs: Date.now() + 2500 }, requestId: "status-save" };
    alice.send("user-status", command);
    assert.equal((await alice.message<{requestId:string;status:string}>("user-status", p => p.requestId === command.requestId)).status, "toilet");
    await person(bob, "status published", p => p.status === "toilet" && p.customStatusText === "On break", alice.id);
    await alice.dropAndReturn();
    assert.equal(alice.person()?.status, "toilet");
    const replacement = await office.join("status_alice");
    assert.equal((await alice.closed()).code, 4011);
    assert.equal(replacement.person()?.status, "toilet");
    await person(replacement, "custom text expires", p => p.customStatusText === "" && p.customStatusEmoji === "" && p.customStatusExpiresAtMs === 0 && p.status === "toilet");
  });
  scenario("reaction and wave reach their reference audiences and shots use equipped weapons", async office => {
    const alice = await office.join("shot_alice", { x: -10, z: 10 });
    const bob = await office.join("shot_bob", { x: -9, z: 10 });
    const other = await office.join("shot_other", { x: 19, z: 18 });
    alice.send("reaction", { emoji: "👍" });
    assert.deepEqual(await other.message("reaction"), { sessionId: alice.id, emoji: "👍" });
    bob.send("user-status", { status: "do-not-disturb", requestId: "busy" });
    await bob.message<{requestId:string}>("user-status", p => p.requestId === "busy");
    alice.send("wave", { targetSessionId: bob.id });
    assert.equal((await alice.message<{status:string}>("wave-status")).status, "waiting");
    assert.equal((await bob.message<{senderSessionId:string}>("wave-notification")).senderSessionId, alice.id);
    alice.send("weapon-equip", "blaster-a");
    await person(alice, "weapon equipped", p => p.weaponId === "blaster-a");
    // contractMap is 60 by 60, and scene coordinates offset each authoritative position by half its dimensions.
    const start = { x: alice.person()!.x + 30, y: 1, z: alice.person()!.z + 30 };
    const end = { x: bob.person()!.x + 30.5, y: 1, z: bob.person()!.z + 30 };
    alice.send("blaster-shot", { start, end, targetSessionId: bob.id });
    assert.equal((await bob.message<{shooterName:string}>("blaster-hit")).shooterName, "shot_alice");
    assert.equal((await other.message<{weaponId:string}>("blaster-shot")).weaponId, "blaster-a");
  });
}
