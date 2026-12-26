export type PreviewRequestState<T> = Readonly<{
  view: "2d" | "3d";
  phase: "picture" | "opening" | "loaded" | "error";
  renderer: T | null;
  attempt: number;
}>;
/** Imports are requested only by a deliberate 3D choice; old answers cannot reopen a picture that was put away. */
export class PreviewRequest<T> {
  private state: PreviewRequestState<T> = {
    view: "2d",
    phase: "picture",
    renderer: null,
    attempt: 0,
  };
  private generation = 0;
  private listeners = new Set<() => void>();
  constructor(private readonly load: () => Promise<T>) {}
  readonly read = () => this.state;
  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private show(state: PreviewRequestState<T>): void {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
  readonly picture = (): void => {
    this.generation++;
    this.show({ ...this.state, view: "2d", phase: "picture", renderer: null });
  };
  readonly open = async (): Promise<void> => {
    const generation = ++this.generation;
    this.show({
      view: "3d",
      phase: "opening",
      renderer: null,
      attempt: generation,
    });
    try {
      const renderer = await this.load();
      if (generation === this.generation)
        this.show({ ...this.state, phase: "loaded", renderer });
    } catch {
      if (generation === this.generation)
        this.show({ ...this.state, phase: "error", renderer: null });
    }
  };
}
