import type { LocalVideoTrack, Room, Track } from "livekit-client";
import { saveAudioInputDevice, saveAudioOutputDevice, type AudioDevicePreferences } from "./audioDevicePreferences";
import { persistMediaDevicePreferences, readMediaDevicePreferences } from "./mediaDevicePreferences";
import { applyCameraBackgroundMode, saveCameraBackgroundMode, type CameraBackgroundMode } from "./cameraBackground";

type DeviceControlRoom = Pick<Room, "switchActiveDevice"> & { localParticipant: Pick<Room["localParticipant"], "getTrackPublication"> };
type DeviceSwitchBindings = {
  rooms(): readonly (DeviceControlRoom | null)[]; audioPreferences: { current: AudioDevicePreferences }; background: { current: CameraBackgroundMode };
  setAudioDevicePreferences(value: AudioDevicePreferences): void; setCameraDeviceId(value: string): void; setCameraBackgroundMode(value: CameraBackgroundMode): void;
  speaker(deviceId: string): Promise<unknown>;
};
const browserServices = { saveAudioInputDevice, saveAudioOutputDevice, readMediaDevicePreferences, persistMediaDevicePreferences, applyCameraBackgroundMode, saveCameraBackgroundMode,
  livekit: (): Promise<{ Track: { Source: { Camera: Track.Source }; Kind: { Video: Track.Kind } } }> => import("livekit-client") };
/** Preserve captured rollback rooms, commit timing and device preference persistence call signatures. */
export function createMediaDeviceSwitches({ rooms, audioPreferences, background, setAudioDevicePreferences, setCameraDeviceId, setCameraBackgroundMode, speaker }: DeviceSwitchBindings,
  services = browserServices) {
  const switchMicrophoneDevice = async (deviceId: string) => {
    const previous = audioPreferences.current;
    const next = { ...previous, inputDeviceId: deviceId };
    audioPreferences.current = next;
    setAudioDevicePreferences(next);
    services.saveAudioInputDevice(deviceId);
    const currentRooms = rooms().filter((room): room is DeviceControlRoom => Boolean(room));
    try {
      await Promise.all(currentRooms.map((room) => room.switchActiveDevice("audioinput", deviceId || "default")));
    } catch (cause) {
      await Promise.allSettled(currentRooms.map((room) => room.switchActiveDevice("audioinput", previous.inputDeviceId || "default")));
      audioPreferences.current = previous;
      setAudioDevicePreferences(previous);
      services.saveAudioInputDevice(previous.inputDeviceId);
      throw cause;
    }
  };

  const switchSpeakerDevice = async (deviceId: string) => {
    const previous = audioPreferences.current;
    const next = { ...previous, outputDeviceId: deviceId };
    audioPreferences.current = next;
    setAudioDevicePreferences(next);
    services.saveAudioOutputDevice(deviceId);
    try { await speaker(deviceId); }
    catch (cause) {
      audioPreferences.current = previous;
      setAudioDevicePreferences(previous);
      services.saveAudioOutputDevice(previous.outputDeviceId);
      throw cause;
    }
  };

  const switchCameraDevice = async (deviceId: string) => {
    const previousPreferences = services.readMediaDevicePreferences();
    const nextDeviceId = deviceId || "default";
    const currentRooms = rooms()
      .filter((room): room is DeviceControlRoom => Boolean(room));
    try {
      await Promise.all(currentRooms.map((room) => room.switchActiveDevice("videoinput", nextDeviceId, nextDeviceId !== "default")));
      services.persistMediaDevicePreferences({ ...previousPreferences, videoinput: nextDeviceId });
      setCameraDeviceId(nextDeviceId);
    } catch (cause) {
      await Promise.allSettled(currentRooms.map((room) => room.switchActiveDevice("videoinput", previousPreferences.videoinput, previousPreferences.videoinput !== "default")));
      throw cause;
    }
  };

  const changeCameraBackgroundMode = async (mode: CameraBackgroundMode) => {
    const previousMode = background.current;
    const { Track } = await services.livekit();
    const currentRooms = rooms()
      .filter((room): room is DeviceControlRoom => Boolean(room));
    const tracks = currentRooms.map((room) => room.localParticipant.getTrackPublication(Track.Source.Camera)?.track)
      .filter((track): track is LocalVideoTrack => Boolean(track && track.kind === Track.Kind.Video));
    try {
      await Promise.all(tracks.map((track) => services.applyCameraBackgroundMode(track, mode)));
      services.saveCameraBackgroundMode(mode);
      background.current = mode;
      setCameraBackgroundMode(mode);
    } catch (cause) {
      await Promise.allSettled(tracks.map((track) => services.applyCameraBackgroundMode(track, previousMode)));
      throw cause;
    }
  };

  return { switchMicrophoneDevice, switchSpeakerDevice, switchCameraDevice, changeCameraBackgroundMode };
}
