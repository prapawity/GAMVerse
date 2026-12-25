import assert from "node:assert/strict";
import test from "node:test";
import { RecordedSound, recordedVoices, type VoiceCircle } from "./recordedSound.js";

const track = (id: string, readyState = "live") => ({ id, readyState, stopped: false, stop() { this.stopped = true; } });
const microphone = (id: string, isMuted = false, more: Record<string, unknown> = {}) => ({ audioTrackPublications: new Map([[id, { source: "microphone", isMuted, track: { mediaStreamTrack: track(id) }, ...more }]]) });

test("my own voice is recorded while my microphone is on, and only then", () => {
  const mine = microphone("me"), circle = { localParticipant: mine, remoteParticipants: new Map([["ann", microphone("ann")]]) } as unknown as VoiceCircle;
  assert.deepEqual(recordedVoices(circle, false).map((item) => item.id), ["me"]);
  assert.deepEqual(recordedVoices(circle, true).map((item) => item.id), ["me", "ann"]);
  mine.audioTrackPublications.get("me")!.isMuted = true;
  assert.deepEqual(recordedVoices(circle, false), []);
  const others = [microphone("gone", false, { track: { mediaStreamTrack: track("gone", "ended") } }), microphone("film", false, { source: "screen_share_audio" }), microphone("none", false, { track: null })];
  for (const localParticipant of others) assert.deepEqual(recordedVoices({ localParticipant } as unknown as VoiceCircle, true), []);
  assert.deepEqual(recordedVoices(null, true), []);
});

test("the recorder gets one sound: the shared one joined with the voice, following the microphone button", () => {
  const heard: string[] = [], picture = track("picture"), film = track("film"), me = track("me"), joined = track("joined");
  let voices: unknown[] = [], check = () => {}, closed = 0;
  const shared = { getAudioTracks: () => [film], getVideoTracks: () => [picture], getTracks: () => [picture, film] };
  const sound = new RecordedSound(shared as never, () => voices as never, {
    mixer: () => ({
      createMediaStreamDestination: () => ({ stream: { getAudioTracks: () => [joined] as never } }),
      createMediaStreamSource: (stream) => { const id = (stream as unknown as { tracks: { id: string }[] }).tracks[0]!.id; return { connect: () => heard.push(id), disconnect: () => heard.splice(heard.indexOf(id), 1) }; },
      resume: async () => undefined, close: async () => { closed += 1; },
    }),
    streamOf: (tracks) => ({ tracks }) as never,
    every: (callback) => { check = callback; return () => { check = () => {}; }; },
  });
  assert.deepEqual((sound.stream as unknown as { tracks: { id: string }[] }).tracks.map((item) => item.id), ["picture", "joined"]);
  assert.deepEqual(heard, ["film"], "the microphone is off");
  voices = [me]; check(); check();
  assert.deepEqual(heard, ["film", "me"], "on: my voice is in, once");
  voices = []; check();
  assert.deepEqual(heard, ["film"], "off again");
  voices = [me]; check(); sound.close();
  assert.deepEqual([heard, closed, film.stopped, picture.stopped, me.stopped], [["film"], 1, true, true, false], "ending the recording never ends my microphone");
});
