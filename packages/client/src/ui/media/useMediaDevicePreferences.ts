import { useRef, useState } from "react";
import { readAudioDevicePreferences, type AudioDevicePreferences } from "./audioDevicePreferences";
import { readMediaDevicePreferences } from "./mediaDevicePreferences";
import { readCameraBackgroundMode, type CameraBackgroundMode } from "./cameraBackground";
import { readNoiseReductionPreference, saveNoiseReductionPreference, type NoiseReductionStatus } from "./noiseReductionControl";

/** Preserve the existing preference hook order and each ref's update policy. */
export function useMediaDevicePreferences(applyNoise: (enabled: boolean) => void) {
  const [noiseReductionEnabled, setNoiseReductionEnabled] = useState(readNoiseReductionPreference);
  const noiseReductionEnabledRef = useRef(noiseReductionEnabled);
  const [noiseReductionStatus, setNoiseReductionStatus] = useState<NoiseReductionStatus>("unknown"), noiseFallback = noiseReductionStatus === "fallback";
  const [audioDevicePreferences, setAudioDevicePreferences] = useState<AudioDevicePreferences>(() => readAudioDevicePreferences());
  const audioDevicePreferencesRef = useRef(audioDevicePreferences);
  audioDevicePreferencesRef.current = audioDevicePreferences;
  const [cameraDeviceId, setCameraDeviceId] = useState(() => readMediaDevicePreferences().videoinput);
  const [cameraBackgroundMode, setCameraBackgroundMode] = useState<CameraBackgroundMode>(() => readCameraBackgroundMode());
  const cameraBackgroundModeRef = useRef(cameraBackgroundMode);
  cameraBackgroundModeRef.current = cameraBackgroundMode;
  const updateNoiseReductionPreference = (enabled: boolean) => {
    noiseReductionEnabledRef.current = enabled;
    setNoiseReductionEnabled(enabled);
    saveNoiseReductionPreference(enabled);
    applyNoise(enabled);
  };
  return { noiseReductionEnabled, noiseReductionEnabledRef, setNoiseReductionStatus, noiseFallback, audioDevicePreferences, setAudioDevicePreferences,
    audioDevicePreferencesRef, cameraDeviceId, setCameraDeviceId, cameraBackgroundMode, setCameraBackgroundMode, cameraBackgroundModeRef, updateNoiseReductionPreference };
}
