import assert from "node:assert/strict";
import test from "node:test";
import { unpublishScreen } from "./unpublishScreen";

test("only the channel of the screen is closed, after LiveKit has taken the track out", async () => {
  const log: string[] = []; const channel = (name: string) => ({ name, sender: { name } as never, stop: () => log.push(`closed ${name}`) }); const microphone = channel("microphone"), screen = channel("screen");
  const track = { sender: screen.sender as unknown } as { sender?: unknown };
  const localParticipant = { unpublishTrack: async () => { track.sender = undefined; log.push("taken out"); } };
  await unpublishScreen({ localParticipant, engine: { pcManager: { publisher: { getTransceivers: () => [microphone, screen] } } } }, track as never); assert.deepEqual(log, ["taken out", "closed screen"]);
  await unpublishScreen({ localParticipant }, track as never); assert.equal(log.length, 3, "a room without a connection is no problem");
});
