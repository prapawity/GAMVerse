import { useEffect, useState, useSyncExternalStore } from "react";
import { personSettings } from "../../settings/browserSettings";
import { sayer } from "../words/words";
import { readAudioDevicePreferences } from "./audioDevicePreferences";
import { openMicrophoneLevel } from "./microphoneLevel";
import { MicrophoneCare, type MicrophoneCareDependencies, type MicrophoneFacts } from "./microphoneCare";

/** Firefox and older Safari do not know this question. */
const askPermission = async (): Promise<PermissionStatus | null> => {
  try { return await navigator.permissions.query({ name: "microphone" as PermissionName }); }
  catch { return null; }
};

const BROWSER: MicrophoneCareDependencies = {
  listDevices: async () => await navigator.mediaDevices?.enumerateDevices() ?? [],
  onDevicesChanged: listener => {
    const devices = navigator.mediaDevices;
    devices?.addEventListener("devicechange", listener);
    return () => devices?.removeEventListener("devicechange", listener);
  },
  permission: async () => (await askPermission())?.state ?? null,
  onPermissionChanged: listener => {
    const asked = askPermission().then(status => { status?.addEventListener("change", listener); return status; });
    return () => void asked.then(status => status?.removeEventListener("change", listener));
  },
  openLevel: openMicrophoneLevel,
  savedMicrophone: () => readAudioDevicePreferences().inputDeviceId,
  now: () => performance.now(),
  every: (run, ms) => { const timer = window.setInterval(run, ms); return () => window.clearInterval(timer); },
};

/** The one watcher of the person's own microphone. `say` shows something good that has just happened. */
export function useMicrophoneCare(say: (sentence: string) => void): { care: MicrophoneCare; facts: MicrophoneFacts } {
  const [care] = useState(() => new MicrophoneCare(BROWSER));
  useEffect(() => {
    care.onSaid = () => say(sayer(personSettings.shown().language)("sound.back"));
    return care.start();
  }, [care]);
  return { care, facts: useSyncExternalStore(care.subscribe, care.facts) };
}
