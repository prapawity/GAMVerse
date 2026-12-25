import assert from "node:assert/strict";
import test from "node:test";
import { goesOut, onAirOf, sameAir, switchDevice } from "./onAir";

const track = {} as never, me = (mic: boolean, camera: boolean) => ({ isMicrophoneEnabled: mic, isCameraEnabled: camera, isScreenShareEnabled: false, getTrackPublication: () => ({ videoTrack: track }) });

test("on air means that the mic is shown as on, whatever the mic of the talk does", () => {
  assert.deepEqual([goesOut(false, true), goesOut(true, false), goesOut(true, undefined), goesOut(false, false), goesOut(false, undefined)], [true, true, true, false, false]);
});

test("off ends every mic that sends; on sends to everybody only while I speak to everybody", () => {
  const press = (on: boolean, air: boolean) => { const log: string[] = []; switchDevice("mic", on, air ? (source, to) => log.push(`all ${source} ${to}`) : null, (to) => log.push(`talk ${to}`)); return log; };
  assert.deepEqual(press(false, true), ["all mic false", "talk false"]);
  assert.deepEqual(press(true, true), ["all mic true"]);
  assert.deepEqual([press(true, false), press(false, false)], [["talk true"], ["talk false"]]);
});

test("a picture is told only while it really goes out, and nothing new is no news", () => {
  assert.deepEqual([onAirOf(me(true, false)).cameraTrack, onAirOf(me(true, true)).cameraTrack === track], [null, true]);
  assert.equal(sameAir(onAirOf(me(true, true)), onAirOf(me(true, true))), true);
  assert.equal(sameAir(onAirOf(me(true, true)), onAirOf(me(false, true))), false);
  assert.equal(sameAir(null, onAirOf(me(false, false))), false);
});
