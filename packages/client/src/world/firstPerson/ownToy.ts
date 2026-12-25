import type { KenneyBlasterId } from "@gammyverse/shared";

export type Toy = KenneyBlasterId | "";

/** Which toy is in the own hand, and when the office hears about it. The hand is empty at first. */
export class OwnToy {
  private toy: Toy = "";
  private session: string | null = null;
  constructor(private readonly tell: (toy: Toy) => void) {}

  get current(): Toy { return this.toy; }

  /** Every choice is told, also the same toy again: the office may have forgotten it. */
  take(toy: Toy): void { this.toy = toy; this.tell(toy); }

  /** Leaving the view puts the toy away. */
  putAway(): void { if (this.toy) this.take(""); }

  /** Asked every frame. After a new connection the office knows an empty hand, so it hears about the toy once more. */
  seenAs(sessionId: string | null): void {
    if (!sessionId || sessionId === this.session) return;
    const again = this.session !== null;
    this.session = sessionId;
    if (again && this.toy) this.tell(this.toy);
  }
}
