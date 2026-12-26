import { APP_VERSION, isServerVersion } from "@gammyverse/shared";

/** How often an open tab asks whether a new version is out. */
export const UPDATE_CHECK_INTERVAL_MS = 30 * 60_000;
/** A new service worker normally takes over at once. After this wait the page reloads anyway. */
export const TAKE_OVER_TIMEOUT_MS = 5_000;
const RELOADED_BY_ITSELF_KEY = "gammyverse.update.reloadedFrom";
const RELOADED_FOR_SERVER_KEY = "gammyverse.update.reloadedForServer";

type Worker = Pick<ServiceWorker, "state" | "postMessage" | "addEventListener">;
type Registration = { active: Worker | null; waiting: Worker | null; installing: Worker | null; update(): Promise<unknown>; addEventListener(type: "updatefound", listener: () => void): void };
export type UpdateBrowser = {
  /** Null in a browser without service workers, or when the page is not served over HTTPS. */
  serviceWorker: { ready: Promise<Registration>; getRegistration(): Promise<unknown>; addEventListener(type: "controllerchange", listener: () => void): void } | null;
  /** Kept per tab, so that a reload that did not help is not repeated for ever. */
  storage: Pick<Storage, "getItem" | "setItem">;
  /** True while the person has typed something that a reload would throw away. */
  hasTypedText(): boolean;
  reload(): void;
};

/** Brings a new release to a page that is already open: by itself outside an office, on a click inside one. */
export class AppUpdate {
  private registration: Registration | null = null;
  private listeners = new Set<() => void>();
  private ready = false;
  private putOff = false;
  private inOffice = false;
  private reloading = false;
  private reloadedForServer: string | null = null;

  constructor(private readonly browser: UpdateBrowser, private readonly version = APP_VERSION) {}

  readonly subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  /** True while the page should offer the new version. */
  readonly offered = () => this.ready && !this.putOff;

  start() {
    const { serviceWorker } = this.browser;
    if (!serviceWorker) return;
    // Another tab of this browser switched to the new version. The old files of this page are gone from the cache.
    serviceWorker.addEventListener("controllerchange", () => { if (!this.reloading) this.found(); });
    void serviceWorker.ready.then(registration => {
      this.registration = registration;
      if (registration.waiting) this.found();
      registration.addEventListener("updatefound", () => this.follow(registration.installing));
      this.follow(registration.installing);
    });
    setInterval(() => this.check(), UPDATE_CHECK_INTERVAL_MS);
  }

  /** Asks for a new version now. Being offline is not an error. */
  check() { this.registration?.update().catch(() => {}); }

  /** The office server says which version it runs. */
  async serverVersion(payload: unknown) {
    if (!isServerVersion(payload) || payload.version === this.version) return;
    if (this.registration) { this.check(); return; }
    // Without a service worker a plain reload brings the new version. One try for each server version.
    if (await this.browser.serviceWorker?.getRegistration()) return;
    if (this.browser.storage.getItem(RELOADED_FOR_SERVER_KEY) === payload.version) return;
    this.reloadedForServer = payload.version;
    this.found();
  }

  setInOffice(inOffice: boolean) {
    this.inOffice = inOffice;
    this.reloadWhenFree();
  }

  later() { this.putOff = true; this.changed(); }

  /** A failed optional download must not cost a person the words they have typed. */
  reloadAfterFailure(): boolean {
    if (this.browser.hasTypedText()) return false;
    this.reload();
    return true;
  }

  reload() {
    if (this.reloading) return;
    this.reloading = true;
    if (this.reloadedForServer) this.browser.storage.setItem(RELOADED_FOR_SERVER_KEY, this.reloadedForServer);
    const waiting = this.registration?.waiting;
    if (!waiting) { this.browser.reload(); return; }
    let done = false;
    const reload = () => { if (!done) { done = true; this.browser.reload(); } };
    waiting.addEventListener("statechange", () => { if (waiting.state === "activated") reload(); });
    waiting.postMessage({ type: "SKIP_WAITING" });
    setTimeout(reload, TAKE_OVER_TIMEOUT_MS);
  }

  private follow(worker: Worker | null) {
    // The first installation is not an update: there is no older version to replace.
    if (!worker || !this.registration?.active) return;
    worker.addEventListener("statechange", () => { if (worker.state === "installed") this.found(); });
  }

  private found() {
    this.ready = true;
    this.putOff = false;
    this.changed();
    this.reloadWhenFree();
  }

  private reloadWhenFree() {
    if (!this.ready || this.inOffice || this.reloading || this.browser.hasTypedText()) return;
    if (this.browser.storage.getItem(RELOADED_BY_ITSELF_KEY) === this.version) return;
    this.browser.storage.setItem(RELOADED_BY_ITSELF_KEY, this.version);
    this.reload();
  }

  private changed() { for (const listener of this.listeners) listener(); }
}

/** Text fields only: a tick box or a slider is quickly set again. */
const TYPED_FIELDS = "textarea, input:not([type=checkbox], [type=radio], [type=range], [type=button], [type=submit], [type=hidden])";

const BROWSER: UpdateBrowser = {
  serviceWorker: typeof navigator === "undefined" || !("serviceWorker" in navigator) ? null : navigator.serviceWorker,
  storage: {
    getItem: key => { try { return window.sessionStorage.getItem(key); } catch { return null; } },
    setItem: (key, value) => { try { window.sessionStorage.setItem(key, value); } catch { /* Private browsing. */ } },
  },
  hasTypedText: () => [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(TYPED_FIELDS)].some(field => field.value !== ""),
  reload: () => window.location.reload(),
};

export const appUpdate = new AppUpdate(BROWSER);
