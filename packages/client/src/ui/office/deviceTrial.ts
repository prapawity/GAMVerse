import { sessionMediaAccess, type SessionMediaAccess } from "../media/sessionMediaAccess";
import type { LocalVideoTrack } from "livekit-client";
import { applyCameraBackgroundMode, type CameraBackgroundMode } from "../media/cameraBackground";
import { openMicrophoneMeter, type MicrophoneMeter } from "../media/DeviceSettingsAudioMeter";
import { MICROPHONE_METER_MAX_PERCENT } from "../media/DeviceSettingsMeter";

export interface TrialDevices { readonly camera: string; readonly mic: string; readonly background: CameraBackgroundMode }
/** What a trial needs from the browser; tests bring their own. */
export interface TrialSource {
  openCamera(id: string, background: CameraBackgroundMode): Promise<{ stream: MediaStream; stop(): void }>;
  openMic(id: string): Promise<{ readLevelPercent(): number; stop(): void }>;
}
export interface TrialListener { trying(on: boolean): void; picture(stream: MediaStream | null): void; /** Whether the mic hears something now; not while the browser still asks, and not after a refusal. */ micOpen?(on: boolean): void; level(level: number): void; failed(device: "mic" | "camera", cause: unknown): void }
const LEVEL_EVERY_MS = 100;
/** A voice at the usual distance has a tenth to a fifth of the full signal; the meter shows it in its middle. */
const LEVEL_GAIN = 4;
export const shownLevel = (percent: number): number => Math.min(1, percent / MICROPHONE_METER_MAX_PERCENT * LEVEL_GAIN);

/** Tries mic and camera on this computer. Nothing is sent, and everything is closed when the settings are. */
export class DeviceTrial {
  private turn = 0;
  private stops: (() => void)[] = [];
  private on = false;
  constructor(private readonly source: TrialSource, private readonly listener: TrialListener, private readonly access: SessionMediaAccess = sessionMediaAccess) {}

  async start(devices: TrialDevices): Promise<void> {
    if (!this.access.available) return;
    this.close();
    const turn = this.turn;
    this.on = true;
    this.stops.push(this.access.subscribe(allowed => { if (!allowed) this.stop(); }));
    this.listener.trying(true);
    const open = async <T extends { stop(): void }>(device: "mic" | "camera", opening: Promise<T>, use: (opened: T) => void) => {
      try {
        const opened = await opening;
        // Closed or started anew meanwhile: the camera must not stay on.
        if (turn !== this.turn) { opened.stop(); return; }
        this.stops.push(() => opened.stop());
        use(opened);
      } catch (cause) { if (turn === this.turn) this.listener.failed(device, cause); }
    };
    await Promise.all([
      open("camera", this.source.openCamera(devices.camera, devices.background), ({ stream }) => this.listener.picture(stream)),
      open("mic", this.source.openMic(devices.mic), (meter) => {
        this.listener.micOpen?.(true);
        const timer = setInterval(() => this.listener.level(shownLevel(meter.readLevelPercent())), LEVEL_EVERY_MS);
        this.stops.push(() => clearInterval(timer));
      }),
    ]);
  }
  /** Another device or picture was chosen. */
  async again(devices: TrialDevices): Promise<void> { if (this.on) await this.start(devices); }
  stop(): void {
    if (!this.on) return;
    this.close();
    this.on = false;
    this.listener.trying(false);
  }
  private close(): void {
    this.turn += 1;
    for (const stop of this.stops.splice(0)) stop();
    this.listener.picture(null);
    this.listener.micOpen?.(false);
    this.listener.level(0);
  }
}

const exact = (id: string) => id && id !== "default" ? { exact: id } : undefined;
export const browserTrial: TrialSource = {
  async openCamera(id, background) {
    const { createLocalVideoTrack } = await import("livekit-client"), track: LocalVideoTrack = await createLocalVideoTrack({ deviceId: exact(id) });
    try { if (background !== "off") await applyCameraBackgroundMode(track, background); } catch (cause) { track.stop(); throw cause; }
    return { stream: new MediaStream([track.mediaStreamTrack]), stop: () => track.stop() };
  },
  async openMic(id) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: exact(id) } }), end = () => stream.getTracks().forEach((track) => track.stop());
    const meter: MicrophoneMeter | null = openMicrophoneMeter(stream, () => undefined);
    if (!meter) { end(); throw new Error("No meter."); }
    return { readLevelPercent: () => meter.readLevelPercent(), stop: () => { meter.dispose(); end(); } };
  },
};
