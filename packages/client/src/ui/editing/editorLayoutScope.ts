import type { OfficeLayoutKind } from "@gammyverse/shared";

export type EditorReadTicket = { office: string; epoch: number; layoutKind: OfficeLayoutKind };
/** A layout switch ends every pending read/write, even when the office id stays the same. */
export class EditorLayoutScope {
  private office = "";
  private epoch = 0;
  private layoutKind: OfficeLayoutKind = "original";
  constructor(private readonly identity: () => string, private readonly changed: (notify: boolean, refresh: boolean, preservePending: boolean) => void) {}
  matches(kind: OfficeLayoutKind): boolean { return this.capture().layoutKind === kind; }
  readKind(): OfficeLayoutKind { return this.layoutKind; }
  capture(): EditorReadTicket {
    this.sync();
    return { office: this.office, epoch: this.epoch, layoutKind: this.layoutKind };
  }
  current(ticket: EditorReadTicket): boolean {
    return ticket.office === this.identity() && ticket.office === this.office && ticket.epoch === this.epoch;
  }
  accept(ticket: EditorReadTicket, kind: OfficeLayoutKind): boolean {
    if (!this.current(ticket)) return false;
    this.receive(kind, false, true);
    return true;
  }
  receive(kind: OfficeLayoutKind, refresh = true, preservePending = false): void {
    this.sync();
    if (kind === this.layoutKind) return;
    this.layoutKind = kind;
    this.invalidate(true, refresh, preservePending);
  }
  invalidate(notify = true, refresh = true, preservePending = false): void { this.epoch += 1; this.changed(notify, refresh, preservePending); }
  private sync(): void {
    const office = this.identity();
    if (office === this.office) return;
    this.office = office;
    this.layoutKind = "original";
    this.invalidate(false);
  }
}
