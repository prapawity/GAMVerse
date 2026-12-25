import type { TrackPublishOptions } from "livekit-client";
import { SCREEN_PUBLISH_OPTIONS } from "../localMediaControls";
import { browserTimer, type Schedule } from "../voiceRetry";

/**
 * The browser begins to send with 9/10 of all that a screen may ever use. On a slow line that fills the queue in front of
 * the voice, and the first picture comes late. So a screen starts modestly and gets its full rate once the line is known.
 * Not lower: with 150 or 300 kbit/s the browser's estimate can stay so low on a still page that the sharp picture never comes.
 */
export const SCREEN_FIRST_BITRATE_BPS = 700_000;
/** The rate is looked at this often. LiveKit can bring the first rate back, when it switches a layer off and on. */
export const SCREEN_RATE_CHECK_MS = 2_500;

const FULL_BITRATE_BPS = SCREEN_PUBLISH_OPTIONS.screenShareEncoding!.maxBitrate;
export const SCREEN_START_OPTIONS: TrackPublishOptions = { ...SCREEN_PUBLISH_OPTIONS, screenShareEncoding: { ...SCREEN_PUBLISH_OPTIONS.screenShareEncoding!, maxBitrate: SCREEN_FIRST_BITRATE_BPS } };

type Sender = Pick<RTCRtpSender, "getParameters" | "setParameters">;
export interface SentPicture { readonly sender?: Sender | undefined }

/** Gives a shared screen its full rate a moment after it went out in a room, each time it does. */
export class ShareRate {
  private cancel: (() => void) | null = null;
  constructor(private readonly schedule: Schedule = browserTimer) {}

  published(picture: SentPicture): void {
    this.stop();
    this.cancel = this.schedule(() => { void this.raise(picture); this.published(picture); }, SCREEN_RATE_CHECK_MS);
  }
  stop(): void { this.cancel?.(); this.cancel = null; }

  private async raise({ sender }: SentPicture): Promise<void> {
    try {
      const parameters = sender?.getParameters(), full = parameters?.encodings?.find(({ maxBitrate }) => maxBitrate === SCREEN_FIRST_BITRATE_BPS);
      if (!full) return;
      full.maxBitrate = FULL_BITRATE_BPS;
      await sender!.setParameters(parameters!);
    } catch (cause) { console.warn("[share] the rate could not be raised, trying again", cause); }
  }
}
