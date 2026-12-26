import type { OfficeLayoutKind } from "@gammyverse/shared";
import { changeDraft, changeEveryStep, redoDraft, startHistory, undoDraft, type DraftHistory } from "./draftHistory";
import { EDITOR_WORDS, listNames } from "./editorWords";
import { sameContent } from "./mapMerge";
import type { SaveProblem } from "./saveWork";
import type { StoredWork } from "./storedWork";

/** So many saves without an answer are remembered, to recognise them when they did arrive. */
const UNANSWERED_KEPT = 20;

export type SendOutcome<T> =
  | { kind: "saved"; value: T; version: number; note: string; /** Something for the person to look at first. */ stay: boolean }
  | { kind: "conflict"; newest: T; version: number; person: string | null }
  /** `base` is what the server has by now: a map can be saved while its furniture is not. */
  | { kind: "problem"; problem: SaveProblem; base: T; version: number };

/** What the map editor and the furniture editor do differently. */
export type EditorRules<T> = {
  /** `unanswered`: earlier saves of this work that may have arrived although no answer came. */
  send(base: T, draft: T, version: number, unanswered: readonly T[], layoutKind: OfficeLayoutKind): Promise<SendOutcome<T>>;
  /** Puts mine beside the earlier versions. True only when the server has all of it. */
  keepAside?(base: T, mine: T, layoutKind: OfficeLayoutKind): Promise<boolean>;
  join(base: T, mine: T, newest: T): { value: T; newestKept: string[] };
  /** What was changed after `sent`, on top of what the server answered. */
  replay(sent: T, later: T, saved: T): T;
  /** Takes over what is nobody's edit (the owners of desks). */
  take(step: T, newest: T): T;
  /** True when nobody's edit differs. */
  same(first: T, second: T): boolean;
  /** The copy of unsaved work in the browser, or null while nobody is signed in. */
  store(layoutKind: OfficeLayoutKind): WorkStore<T> | null;
  /** Called after the editor closed, whatever the reason. */
  onClosed(): void;
};
export type WorkStore<T> = { read(): StoredWork<T> | null; write(work: Omit<StoredWork<T>, "at">): unknown; clear(): void };

type Known<T> = { value: T; version: number };
type OpenWork<T> = {
  /** Another number after every opening and restart, so that a late answer cannot reach work it does not belong to. */
  id: number;
  layoutKind: OfficeLayoutKind; epoch: number;
  base: T; version: number; history: DraftHistory<T>;
  /** The newest state of the server this browser has heard of, also while the draft does not follow it. */
  newest: Known<T>;
  unanswered: readonly T[];
  store: WorkStore<T> | null;
};
export type EditorState<T> = {
  open: OpenWork<T> | null;
  saving: boolean;
  /** After a conflict: mine is on its way to the earlier versions. */
  settling: boolean;
  problem: SaveProblem | null;
  note: string | null;
  conflict: (Known<T> & { person: string | null }) | null;
  /** Unsaved work of last time, offered before the editor opens. */
  offer: { stored: StoredWork<T>; newest: T; version: number } | null;
};

/**
 * One editor with work that others do not see yet. Every way in which this work could be lost is decided here: undo and
 * redo, saving and its answer, news of others, conflicts, closing. It knows nothing of React or of the screen.
 */
export class EditorSession<T> {
  private state: EditorState<T> = { open: null, saving: false, settling: false, problem: null, note: null, conflict: null, offer: null };
  private readonly listeners = new Set<() => void>();
  private openings = 0;
  private layoutKind: OfficeLayoutKind = "original";
  private epoch = 0;
  private savingOperation: object | null = null;
  private settlingOperation: object | null = null;
  private readonly officeDepartures = new Set<number>();

  constructor(private readonly rules: EditorRules<T>) {}

  readonly read = () => this.state;
  readonly subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  readonly opened = () => this.state.open !== null;
  readonly showing = () => this.state.open !== null || this.state.offer !== null;
  readonly isDirty = () => { const { open } = this.state; return open !== null && !sameContent(open.base, open.history.present); };
  readonly draft = () => this.state.open?.history.present ?? null;
  readonly base = () => this.state.open?.base ?? null;
  readonly setNote = (note: string | null) => this.patch({ note });

  /** Another layout is a separate document, never a merge target. */
  readonly layoutChanged = (kind: OfficeLayoutKind) => {
    if (kind === this.layoutKind) return;
    this.suspend();
    this.layoutKind = kind;
  };
  /** A rejected or superseded request cannot later clear the retained draft. */
  readonly suspend = (reason: "layout" | "office" = "layout") => {
    if (reason === "office" && this.state.saving && this.state.open) this.officeDepartures.add(this.state.open.id);
    this.epoch += 1;
    this.close(true);
  };

  /** Opens the editor, or offers unsaved work of last time first. */
  readonly open = (newest: T, version: number, layoutKind: OfficeLayoutKind = "original") => {
    this.layoutChanged(layoutKind);
    const candidate = this.rules.store(layoutKind)?.read() ?? null;
    const stored = candidate && (candidate.layoutKind ?? "original") === layoutKind ? candidate : null;
    if (stored && !sameContent(stored.base, stored.draft)) this.patch({ offer: { stored, newest, version } });
    else this.start(newest, newest, version);
  };
  /** Goes on with the work of last time: on the newest state where nobody touched the same things, otherwise Save tells what to do. */
  readonly resume = () => {
    const { offer } = this.state;
    if (!offer) return;
    const { stored, newest, version } = offer, joined = this.rules.join(stored.base, stored.draft, newest);
    if (joined.newestKept.length === 0) this.start(newest, joined.value, version);
    else this.start(this.rules.take(stored.base, newest), this.rules.take(stored.draft, newest), stored.version, { value: newest, version });
  };
  readonly dropStored = () => { const { offer } = this.state; if (offer) this.start(offer.newest, offer.newest, offer.version); };
  /** Decides nothing: the stored work is offered again next time. */
  readonly decideLater = () => this.close(true);

  readonly change = (next: T | ((current: T) => T), key?: string) => {
    const { open } = this.state;
    if (open) this.setOpen({ ...open, history: changeDraft(open.history, typeof next === "function" ? (next as (current: T) => T)(open.history.present) : next, key) });
  };
  readonly undo = () => this.step(undoDraft);
  readonly redo = () => this.step(redoDraft);

  /** Everything was taken back by hand: there is nothing left to store or to try again. */
  readonly tidy = () => {
    const { open, problem } = this.state;
    if (!open || this.isDirty()) return;
    open.store?.clear();
    if (problem) this.patch({ problem: null });
  };
  /** Writes unsaved work into the browser. */
  readonly flush = () => {
    const { open } = this.state;
    if (open && this.isDirty()) open.store?.write({ base: open.base, draft: open.history.present, version: open.version, layoutKind: open.layoutKind });
  };
  /** `keep`: the work was neither saved nor given up, so its copy in the browser stays for the next time. */
  readonly close = (keep = false) => {
    const { open, offer } = this.state;
    if (keep) this.flush(); else open?.store?.clear();
    this.savingOperation = this.settlingOperation = null;
    this.patch({ open: null, saving: false, settling: false, problem: null, conflict: null, offer: null });
    if (open || offer) this.rules.onClosed();
  };

  /** True when the server has everything. The editor closes then, unless `stay` is set or there is something to read. */
  readonly save = async (stay = false): Promise<boolean> => {
    const { open, saving, settling } = this.state;
    if (!open || saving || settling) return false;
    if (!this.isDirty()) { if (!stay) this.close(); return true; }
    const sent = open.history.present, operation = this.savingOperation = {};
    this.patch({ saving: true, problem: null });
    try { return this.answered(open, sent, await this.rules.send(open.base, sent, open.version, open.unanswered, open.layoutKind), stay); }
    finally {
      this.officeDepartures.delete(open.id);
      if (this.savingOperation === operation) { this.savingOperation = null; this.patch({ saving: false }); }
    }
  };

  /** The office changed under an open editor. Untouched work follows; unsaved work takes over only what is nobody's edit. */
  readonly receive = (value: T, version: number, layoutKind: OfficeLayoutKind = this.layoutKind) => {
    this.layoutChanged(layoutKind);
    const { open, conflict, offer, saving, settling } = this.state, newest = { value, version };
    if (offer && version >= offer.version) this.patch({ offer: { ...offer, newest: value, version } });
    // A message of before my own save can arrive after its answer.
    if (!open || version < open.newest.version) return;
    if (this.isDirty() || saving || settling || open.history.future.length > 0) {
      const take = (step: T) => this.rules.take(step, value), history = changeEveryStep(open.history, take);
      this.patch({ open: { ...open, newest, history, base: history === open.history ? open.base : take(open.base) }, conflict: conflict && version >= conflict.version ? { ...conflict, ...newest } : conflict });
    } else if (sameContent(open.base, value)) this.patch({ open: { ...open, version, newest }, conflict: null });
    else this.patch({ open: { ...open, base: value, version, newest, history: startHistory(value) }, conflict: null });
  };

  /**
   * After a conflict. Mine is put aside first whenever a part of it is not in what comes next; only then the editor moves on.
   * The person may go on building or leave meanwhile: what was added is put aside too, and a closed editor stays closed.
   */
  readonly settle = async (way: "join" | "keepMine"): Promise<void> => {
    const id = this.state.open?.id;
    if (id === undefined || !this.state.conflict || this.state.settling || this.state.saving) return;
    const operation = this.settlingOperation = {};
    this.patch({ settling: true, note: null });
    try {
      for (let kept: T | null = null; ;) {
        const { open, conflict } = this.state;
        if (!open || open.id !== id || !conflict) return;
        const mine = open.history.present, joined = way === "join" ? this.rules.join(open.base, mine, conflict.value) : null;
        const allInNext = joined ? joined.newestKept.length === 0 : this.rules.same(open.base, mine);
        if (allInNext || kept !== null && this.rules.same(kept, mine)) {
          this.start(conflict.value, joined?.value ?? conflict.value, conflict.version);
          this.setNote(!joined ? EDITOR_WORDS.keptAside : joined.newestKept.length ? EDITOR_WORDS.joinedWithout(listNames(joined.newestKept), conflict.person) : EDITOR_WORDS.joined);
          return;
        }
        const done = await this.rules.keepAside?.(open.base, mine, open.layoutKind) ?? false;
        if (this.state.open?.id !== id) return;
        if (!done) { this.setNote(EDITOR_WORDS.keepFailed); return; }
        kept = mine;
      }
    } finally { if (this.settlingOperation === operation) { this.settlingOperation = null; this.patch({ settling: false }); } }
  };

  private answered(before: OpenWork<T>, sent: T, outcome: SendOutcome<T>, stay: boolean): boolean {
    const officeDeparture = this.officeDepartures.delete(before.id);
    if (before.epoch !== this.epoch) {
      if (officeDeparture && outcome.kind === "saved") {
        const stored = before.store?.read();
        if (stored && stored.version === before.version && sameContent(stored.base, before.base) && sameContent(stored.draft, sent)) before.store?.clear();
      }
      return false;
    }
    const now = this.state.open, saved = outcome.kind === "saved";
    if (outcome.kind === "problem" && outcome.problem.layoutChanged) { this.suspend(); return false; }
    if (!now || now.id !== before.id) {
      // Closed while the answer was on its way. Work that arrived need not be offered again.
      const stored = saved && !now ? before.store?.read() : null;
      if (stored && sameContent(stored.draft, sent)) before.store?.clear();
      return saved;
    }
    if (outcome.kind === "conflict") {
      const { newest: value, version, person } = outcome;
      this.patch({ open: { ...now, unanswered: [] }, conflict: { ...(now.newest.version > version ? now.newest : { value, version }), person } });
      return false;
    }
    if (outcome.kind === "problem") {
      const { problem, base, version } = outcome, unanswered = problem.retry && !now.unanswered.includes(sent) ? [...now.unanswered, sent].slice(-UNANSWERED_KEPT) : now.unanswered;
      this.patch({ problem, open: { ...now, base, version, unanswered, newest: { ...now.newest, value: this.rules.join(before.base, base, now.newest.value).value } } });
      return false;
    }
    // Others may have been faster with other things while this editor was open, so my changes go on top of the newest state.
    const newest = { value: this.rules.join(before.base, outcome.value, now.newest.value).value, version: Math.max(outcome.version, now.newest.version) };
    const untouched = this.rules.same(now.history.present, sent), answer = this.rules.take(outcome.value, newest.value);
    // What was changed while the save was on its way stays as unsaved work on top of the answer.
    this.patch({ note: outcome.note, open: untouched
      ? { ...now, base: newest.value, version: newest.version, newest, unanswered: [], history: startHistory(newest.value) }
      : { ...now, base: answer, version: outcome.version, newest, unanswered: [], history: changeEveryStep(now.history, (step) => this.rules.replay(sent, step, answer)) } });
    if (untouched && !stay && !outcome.stay) this.close();
    return untouched;
  }

  private start(base: T, draft: T, version: number, newest: Known<T> = { value: base, version }) {
    this.patch({ problem: null, conflict: null, offer: null, open: { id: ++this.openings, base, version, newest, unanswered: [], history: changeDraft(startHistory(base), draft), layoutKind: this.layoutKind, epoch: this.epoch, store: this.rules.store(this.layoutKind) } });
  }
  private step(move: (history: DraftHistory<T>) => DraftHistory<T>) {
    const { open, saving } = this.state;
    if (open && !saving) this.setOpen({ ...open, history: move(open.history) });
  }
  private setOpen(open: OpenWork<T>) { if (open.history !== this.state.open?.history) this.patch({ open }); }
  private patch(next: Partial<EditorState<T>>) {
    this.state = { ...this.state, ...next };
    for (const listener of this.listeners) listener();
  }
}
