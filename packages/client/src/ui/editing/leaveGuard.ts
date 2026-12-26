import type { EditorKind } from "./storedWork";

/** What an open editor would lose. `save` answers true only when the server has the work. */
export type UnsavedWork = { kind: EditorKind; what: string; save(): Promise<boolean>; drop(): void };
export type LeaveQuestion = { kind: EditorKind; what: string; saving: boolean };

/** Every way out of an editor goes through `ask`: without unsaved work it leaves at once, otherwise the person decides first. */
export class LeaveGuard {
  private leave: (() => void) | null = null;
  private question: LeaveQuestion | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly work: () => UnsavedWork | null) {}

  readonly read = () => this.question;
  readonly subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  readonly blocks = () => this.work() !== null;

  readonly ask = (leave: () => void) => {
    if (this.question?.saving) return;
    const work = this.work();
    if (!work) { leave(); return; }
    this.leave = leave;
    this.show({ kind: work.kind, what: work.what, saving: false });
  };
  /** The document or account ended while the question was waiting. This never drops its work. */
  readonly cancel = () => { this.end(); };
  /** The safe answer; Esc means the same. */
  readonly goOn = () => { if (!this.question?.saving) this.end(); };
  readonly doNotKeep = () => {
    if (!this.question || this.question.saving) return;
    const leave = this.end();
    this.work()?.drop();
    leave?.();
  };
  /** When saving fails the person stays in the editor, where the reason stands beside Save. */
  readonly save = async () => {
    const work = this.work();
    if (!this.question || this.question.saving || !work) return;
    this.show({ ...this.question, saving: true });
    const question = this.question;
    const saved = await work.save().catch(() => false);
    if (this.question !== question) return;
    const leave = this.end();
    if (saved) leave?.();
  };

  private end() { const leave = this.leave; this.leave = null; this.show(null); return leave; }
  private show(question: LeaveQuestion | null) { this.question = question; for (const listener of this.listeners) listener(); }
}
