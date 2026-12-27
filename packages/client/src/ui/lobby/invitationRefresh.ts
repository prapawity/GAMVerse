import type { PatientLoad } from "../entry/patientLoad";

const INVITATION_REFRESH_MS = 30_000;
type Page = Pick<Window, "addEventListener" | "removeEventListener"> & {
  document: Pick<Document, "addEventListener" | "removeEventListener" | "hidden">;
};

/** Reuse the current search and page, including the loader's retry and in-flight request. */
export function watchInvitations<T>(list: PatientLoad<T>, page: Page = window) {
  let timer: ReturnType<typeof setInterval> | undefined;
  const pause = () => {
    clearInterval(timer);
    timer = undefined;
    list.stop();
  };
  const refresh = () => {
    if (timer === undefined || page.document.hidden) return;
    if (list.read().phase === "done") list.start();
    else list.tryNow(); // Does nothing during a load or a retry.
  };
  const visibility = () => {
    if (page.document.hidden) return pause();
    if (timer !== undefined) return;
    timer = setInterval(refresh, INVITATION_REFRESH_MS);
    list.start();
  };
  page.document.addEventListener("visibilitychange", visibility);
  page.addEventListener("focus", refresh);
  page.addEventListener("online", refresh);
  visibility();
  return () => {
    page.document.removeEventListener("visibilitychange", visibility);
    page.removeEventListener("focus", refresh);
    page.removeEventListener("online", refresh);
    pause();
  };
}
