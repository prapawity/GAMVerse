import { readAcceptedEditorSource } from "./readAcceptedEditorSource";
import type { OfficeLayoutKind } from "@gammyverse/shared";
import type { MapEditorLease, MapEditorLock } from "./mapEditorLock";

/** Load under the grant that started this read, not whichever room is current when it finishes. */
export async function openMapEditorSource<Ticket, Source extends { layoutKind: OfficeLayoutKind }>({
  lock, lease, capture, accept, current, read, opened, failed,
}: {
  lock: MapEditorLock; lease: MapEditorLease | null;
  capture(): Ticket; accept(ticket: Ticket, source: Source): boolean; current(ticket: Ticket): boolean;
  read(): Promise<Source>; opened(source: Source): void; failed(cause: unknown): void;
}): Promise<void> {
  if (!lease) return;
  const ticket = capture();
  try {
    const source = await readAcceptedEditorSource({ read, current: () => lock.current(lease) && current(ticket), accept: value => accept(ticket, value) && lock.current(lease) });
    if (!source) { lock.release(lease); return; }
    lock.own(lease);
    opened(source);
  } catch (cause) {
    const stillOwned = lock.current(lease) && current(ticket);
    lock.release(lease);
    if (stillOwned) failed(cause);
  }
}
