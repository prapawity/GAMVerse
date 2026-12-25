import { LocalCapture, type LocalCaptureEvents } from "./localCapture";
import { RecordedSound } from "./recordedSound";

type Sound = Pick<RecordedSound, "stream" | "close">;

/** Records the shared picture with the joined sound. The mixer is closed when the recording ends, and when it cannot start. */
export function captureWithVoices(sound: Sound, mimeType: string, events: LocalCaptureEvents, start = (stream: MediaStream, all: LocalCaptureEvents) => new LocalCapture(stream, mimeType, all)): LocalCapture {
  try { return start(sound.stream, { ...events, finished: (result) => { sound.close(); events.finished(result); } }); }
  catch (cause) { sound.close(); throw cause; }
}
