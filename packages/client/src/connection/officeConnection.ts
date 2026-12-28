import type { OfficePerson, OfficeView } from "@gammyverse/shared/officeProtocol";

/** The data the page reads. Both schema maps and ordinary maps provide these operations. */
export type OfficePeople = Pick<ReadonlyMap<string, OfficePerson>, "get" | "size" | "values" | "keys" | "entries" | typeof Symbol.iterator> & { forEach(callback: (person: OfficePerson, id: string) => void): void };
export type OfficeConnectionState = {
  players: OfficePeople;
  spotlightEpoch: OfficeView["spotlightEpoch"];
  spotlightUsernames: Pick<ReadonlyMap<string, boolean>, "get" | "size" | "values" | "keys" | "entries" | typeof Symbol.iterator> & { forEach(callback: (enabled: boolean, username: string) => void): void };
};

/** One office session. Its identity and state stay live throughout a short loss of the line. */
export interface OfficeConnection {
  readonly roomId: string;
  readonly sessionId: string;
  readonly state: OfficeConnectionState;
  readonly people: OfficePeople;
  readonly isOpen: boolean;
  send(event: string, payload?: unknown): void;
  onMessage<Payload = unknown>(event: string, callback: (payload: Payload) => void): () => void;
  onStateChange(callback: (state: OfficeConnectionState) => void): () => void;
  onDrop(callback: (code: number, reason?: string) => void): () => void;
  onReconnect(callback: () => void): () => void;
  onLeave(callback: (code: number, reason?: string) => void): () => void;
  onError(callback: (code: number, message?: string) => void): () => void;
  watchConnection(): () => void;
  leave(): Promise<number>;
  /** Releases an open session or completes cleanup when its line has already closed. */
  close(): void;
}
