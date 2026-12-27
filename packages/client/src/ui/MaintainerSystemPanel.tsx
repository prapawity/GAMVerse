import { useCallback, useEffect, useRef, useState } from "react";
import { HelpContactForm } from "./HelpContactForm";
import { PlatformSwitches } from "./PlatformSwitches";
import { Button } from "./kit";
import { plainText, requestJson } from "./entry/plainRequest";
import { useWords } from "./words/useWords";
import { sayNow } from "./words/sayNow";
import { useDayWriter } from "./words/useDayWriter";
import { serverText } from "./words/serverText";
import { IconButton } from "./kit/IconButton";
import { DashboardOverview, type MaintainerOverview } from "./maintainer/DashboardOverview";
const REFRESH_INTERVAL_MS = 30_000;
export function MaintainerSystemPanel({
  endpoint,
  view = "overview",
  onOfficeCreationChange,
}: {
  endpoint: string;
  view?: "overview" | "platform";
  onOfficeCreationChange?(enabled: boolean): void;
}) {
  const say = useWords(),
    write = useDayWriter();
  const [overview, setOverview] = useState<MaintainerOverview | null>(null),
    [loading, setLoading] = useState(true),
    [refreshing, setRefreshing] = useState(false),
    [error, setError] = useState<string | null>(null),
    [updated, setUpdated] = useState<string | null>(null);
  const inFlight = useRef(false),
    generation = useRef(0),
    mounted = useRef(false);
  const refresh = useCallback(
    async (signal?: AbortSignal, initial = false) => {
      if (inFlight.current) return;
      inFlight.current = true;
      const at = generation.current;
      initial ? setLoading(true) : setRefreshing(true);
      setError(null);
      try {
        const data = await requestJson<MaintainerOverview>(
          `${endpoint}/api/maintainer/overview`,
          { failure: sayNow("maint.loadFailed"), signal },
        );
        if (!signal?.aborted && mounted.current && at === generation.current) {
          setOverview(data);
          setUpdated(new Date().toISOString());
        }
      } catch (cause) {
        if (!signal?.aborted && mounted.current && at === generation.current)
          setError(plainText(cause, sayNow("maint.loadFailed")));
      } finally {
        if (at === generation.current) {
          inFlight.current = false;
          if (mounted.current && !signal?.aborted) {
            setLoading(false);
            setRefreshing(false);
          }
        }
      }
    },
    [endpoint],
  );
  useEffect(() => {
    if (view !== "overview") return;
    generation.current++;
    mounted.current = true;
    inFlight.current = false;
    const controller = new AbortController();
    void refresh(controller.signal, true);
    const timer = window.setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
    return () => {
      mounted.current = false;
      generation.current++;
      inFlight.current = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [refresh, view]);
  if (view === "platform")
    return (
      <section className="mw-panel mw-platform" aria-label={say("maint.switches")}>
        <p className="mw-muted">{say("maint.switchEffect")}</p>
        <PlatformSwitches
          endpoint={endpoint}
          onOfficeCreationChange={onOfficeCreationChange}
        />
        <HelpContactForm endpoint={endpoint} />
      </section>
    );
  return (
    <section className="mw-dashboard" aria-label={say("maint.overview")}>
      <div className="mw-dashboard-toolbar">
        <div className="mw-actions mw-refresh">
          <span className="mw-muted">
            {refreshing
              ? say("maint.refreshing")
              : updated
                ? say("maint.updated", { time: write.time(updated) })
                : say("maint.notUpdated")}
          </span>
          <IconButton
            icon="turn"
            word={say("maint.refreshData")}
            busy={loading || refreshing}
            onPress={() => void refresh(undefined, !overview)}
          />
        </div>
      </div>
      {error && (
        <div className="mw-feedback" role="alert">
          <p>
            {say("maint.loadFailed")}{" "}
            {say(overview ? "maint.older" : "maint.healthUnknown")}
          </p>
          <details>
            <summary>{say("maint.technical")}</summary>
            {serverText(error)}
          </details>
          <Button
            word={say("maint.retry")}
            busy={refreshing}
            onPress={() => void refresh(undefined, !overview)}
          />
        </div>
      )}
      {loading && !overview ? <p className="mw-dashboard-loading" role="status">{say("maint.loading")}</p> : overview && <DashboardOverview overview={overview} />}
    </section>
  );
}
