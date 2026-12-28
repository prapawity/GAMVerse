import type { OfficeState } from "@gammyverse/shared";

/** One office session. Its identity and state stay live throughout a short loss of the line. */
export interface OfficeConnection {
  readonly roomId: string;
  readonly sessionId: string;
  readonly state: OfficeState;
  readonly people: OfficeState["players"];
  readonly isOpen: boolean;
  send(event: string, payload?: unknown): void;
  onMessage<Payload = unknown>(event: string, callback: (payload: Payload) => void): () => void;
  onStateChange(callback: (state: OfficeState) => void): () => void;
  onDrop(callback: (code: number, reason?: string) => void): () => void;
  onReconnect(callback: () => void): () => void;
  onLeave(callback: (code: number, reason?: string) => void): () => void;
  onError(callback: (code: number, message?: string) => void): () => void;
  watchConnection(): () => void;
  leave(): Promise<number>;
  /** Releases an open session or completes cleanup when its line has already closed. */
  close(): void;
}
