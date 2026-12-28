import type { UserStatus } from "@gammyverse/shared";

export type StatusSelectionActions = {
  context(): string | null;
  save(status: UserStatus): Promise<boolean>;
  saved(status: UserStatus): void;
  visitRestroom(): boolean;
  cancelRestroom(): void;
  visitFailed(): void;
};

/** A newer selection or office invalidates a late acknowledgement. Only a saved restroom status starts travel. */
export class StatusSelection {
  private generation = 0;
  private pending: Promise<boolean> = Promise.resolve(false);
  constructor(private readonly actions: StatusSelectionActions) {}
  invalidate = (): void => { this.generation += 1; };
  select = async (status: UserStatus): Promise<boolean> => {
    const generation = ++this.generation, context = this.actions.context(), previous = this.pending;
    if (status !== "toilet") this.actions.cancelRestroom();
    const current = () => generation === this.generation && context !== null && context === this.actions.context();
    // Queue the latest selection behind the outstanding acknowledgement, since status saves have one request slot.
    const saving = previous.catch(() => false).then(() => current() ? this.actions.save(status) : false);
    this.pending = saving;
    const saved = await saving.catch(() => false);
    if (!saved || !current()) return false;
    this.actions.saved(status);
    if (status === "toilet" && !this.actions.visitRestroom()) this.actions.visitFailed();
    return true;
  };
}
