import type { WorldProps } from "../worldProps";
import type { ViewReason } from "../map2d/mapViewPreference";
import type { MapViewName } from "./mapControls";

export type SceneTarget = { view: Exclude<MapViewName, "2d">; reason: ViewReason };
export type SceneProgress = "loading" | "failed" | null;

/** The recording belongs to this tab until its local file has finished saving. The editors own their own exit guards. */
export function canOfferSceneReload(state: Pick<WorldProps, "buildMode" | "mapEditMode" | "recordingLocally">) {
  return !state.buildMode && !state.mapEditMode && !state.recordingLocally;
}

/** Only the last choice may change the map. Dynamic imports cannot be aborted, so cancel the handoff instead. */
export class SceneRequest<T> {
  private failures = 0;
  private current: SceneTarget | null = null;
  private loading: Promise<T> | null = null;
  private loaded: T | null = null;
  private opened = false;
  private waitingForEditor: ((ready: boolean) => void) | null = null;

  constructor(
    private readonly load: () => Promise<T>,
    private readonly progress: (step: SceneProgress) => void,
    private readonly show: (scene: T, target: SceneTarget) => void,
  ) {}

  get retryFailed() {
    return this.failures > 1;
  }
  get target() {
    return this.current;
  }
  get ready() {
    // The 2D portrait renderer uses this to opt in to WebGL snapshots.
    return this.opened ? this.loaded : null;
  }

  /** Only code is downloaded. The renderer is mounted after an explicit view request. */
  preload(): void {
    if (!this.current && !this.loaded && !this.loading) this.loadCode();
  }

  /** Prepare the map editor before asking the server to lock the map. The view changes only once the editor opens. */
  prepareEditor(): Promise<boolean> {
    if (this.waitingForEditor) {
      // Another press after a failed download retries the original request. Only its first caller can take the lock.
      if (!this.loading) this.retry();
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      this.waitingForEditor = resolve;
      this.start({ view: "3d", reason: "editor" });
    });
  }

  request(target: SceneTarget): void {
    this.finishEditor(false);
    this.start(target);
  }

  private finishEditor(ready: boolean): boolean {
    const finish = this.waitingForEditor;
    this.waitingForEditor = null;
    finish?.(ready);
    return Boolean(finish);
  }

  private start(target: SceneTarget): void {
    this.current = target;
    if (this.loaded) {
      this.open(this.loaded);
      return;
    }
    this.progress("loading");
    if (this.loading) return;
    this.loadCode();
  }

  private loadCode(): void {
    this.loading = this.load();
    void this.loading.then(
      (scene) => {
        this.loading = null;
        this.loaded = scene;
        if (this.current) this.open(scene);
      },
      () => {
        this.loading = null;
        if (this.current) {
          this.failures += 1;
          this.progress("failed");
        }
      },
    );
  }

  private open(scene: T): void {
    const target = this.current;
    if (!target) return;
    this.opened = true;
    this.failures = 0;
    this.current = null;
    this.progress(null);
    if (!this.finishEditor(true)) this.show(scene, target);
  }

  retry(): void {
    if (this.current) this.start(this.current);
  }

  cancel(): void {
    this.failures = 0;
    this.finishEditor(false);
    if (!this.current) return;
    this.current = null;
    this.progress(null);
  }

  /** React may clean up and restart an effect with the same instance. No state update is needed on teardown. */
  detach(): void {
    this.failures = 0;
    this.current = null;
    this.finishEditor(false);
  }
}
