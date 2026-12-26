import { useLayoutEffect, useRef, useState } from "react";
import { plainText } from "./entry/plainRequest";
import { usePatientLoad } from "./entry/usePatientLoad";
import { Button, Question, Switch } from "./kit";
import {
  PLATFORM_FEATURE_KEYS,
  pressSwitch,
  readPlatformFeatures,
  setPlatformFeature,
  type PlatformFeatureKey,
  type PlatformFeatures,
} from "./workspace/platformFeatureSwitch";
import {
  buttonAfterQuestion,
  featureWord,
  platformFeaturePresentation,
} from "./maintainer/maintainerView";
import { saveReadback } from "./maintainer/saveReadback";
import { useWords } from "./words/useWords";
import { sayNow } from "./words/sayNow";
import { serverText } from "./words/serverText";

export function PlatformSwitches({
  endpoint,
  onOfficeCreationChange,
}: {
  endpoint: string;
  onOfficeCreationChange?(enabled: boolean): void;
}) {
  const say = useWords(),
    holder = useRef<HTMLElement>(null),
    inFlight = useRef(false),
    previousQuestion = useRef<PlatformFeatureKey | null>(null);
  const [features, setFeatures] = useState<PlatformFeatures | null>(null),
    [asked, setAsked] = useState<PlatformFeatureKey | null>(null),
    [saving, setSaving] = useState<PlatformFeatureKey | null>(null),
    [reading, setReading] = useState(false);
  const [changed, setChanged] = useState<{
    key: PlatformFeatureKey;
    enabled: boolean;
  } | null>(null);
  const [problem, setProblem] = useState<{
    status: "refused" | "reread" | "unknown";
    raw?: string;
  } | null>(null);
  const apply = (value: PlatformFeatures) => {
    setFeatures(value);
    onOfficeCreationChange?.(value.officeCreation);
  };
  const loading = usePatientLoad(
    `${endpoint}:switches`,
    (signal) => readPlatformFeatures(endpoint, { signal }),
    setFeatures,
    say("maint.loadFailed"),
  );
  useLayoutEffect(() => {
    const prior = previousQuestion.current;
    previousQuestion.current = asked;
    if (!prior || asked) return;
    const row = holder.current?.querySelector(`[data-feature="${prior}"]`);
    const target =
      buttonAfterQuestion(
        [...(row?.querySelectorAll("button") ?? [])],
        featureWord(say, prior, "title"),
      ) ??
      buttonAfterQuestion(
        [...(holder.current?.querySelectorAll("button") ?? [])],
        "",
      );
    target?.focus({ preventScroll: true });
  }, [asked, say]);
  const readCurrent = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setReading(true);
    try {
      apply(await readPlatformFeatures(endpoint));
      setProblem({ status: "reread" });
    } catch (cause) {
      setProblem({
        status: "unknown",
        raw: plainText(cause, sayNow("maint.loadFailed")),
      });
    } finally {
      inFlight.current = false;
      setReading(false);
    }
  };
  const change = async (key: PlatformFeatureKey, enabled: boolean) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(key);
    // Keep the previous result visible until this request has a known outcome.
    const result = await saveReadback(
      () => setPlatformFeature(endpoint, key, enabled),
      () => readPlatformFeatures(endpoint),
    );
    if (result.status === "saved" || result.status === "reread") {
      apply(result.value);
      setChanged(
        result.status === "saved"
          ? { key, enabled: result.value[key] === true }
          : null,
      );
      setProblem(result.status === "saved" ? null : { status: "reread" });
    } else {
      setChanged(null);
      setProblem({
        status: result.status,
        raw: plainText(result.error, sayNow("maint.failed")),
      });
    }
    inFlight.current = false;
    setSaving(null);
    setAsked(null);
  };
  if (!features)
    return (
      <div
        className="mw-feedback"
        role={loading.state.phase === "trouble" ? "alert" : "status"}
      >
        <p>
          {loading.state.phase === "trouble"
            ? serverText(loading.state.text)
            : say("maint.readingSwitches")}
        </p>
        <Button
          word={say("maint.retry")}
          busy={loading.state.phase === "loading"}
          onPress={loading.tryNow}
        />
      </div>
    );
  return (
    <section
      ref={holder}
      className="mw-feature-list"
      aria-label={say("maint.switches")}
    >
      {changed && (
        <div className="mw-feedback" role="status">
          <p>
            {say("maint.featureChanged", {
              name: featureWord(say, changed.key, "title"),
              state: say(changed.enabled ? "settings.on" : "settings.off"),
            })}
          </p>
          <Button
            icon="undo"
            word={say("maint.undo")}
            busy={saving !== null || reading}
            onPress={() => void change(changed.key, !changed.enabled)}
          />
        </div>
      )}
      {problem && (
        <div className="mw-feedback" role="alert">
          <p>
            {problem.status === "refused"
              ? serverText(problem.raw ?? say("maint.failed"))
              : say(
                  problem.status === "unknown"
                    ? "maint.saveUnknown"
                    : "maint.saveReadback",
                )}
          </p>
          {problem.status === "unknown" && problem.raw && (
            <p>{serverText(problem.raw)}</p>
          )}
          {problem.status === "unknown" && (
            <Button
              word={say("maint.readCurrent")}
              busy={saving !== null || reading}
              onPress={() => void readCurrent()}
            />
          )}
        </div>
      )}
      {PLATFORM_FEATURE_KEYS.map((key) => {
        const { enabled, unavailable, help } = platformFeaturePresentation(
          say,
          features,
          key,
        );
        return (
          <div className="mw-feature" key={key} data-feature={key}>
            {asked === key ? (
              <Question
                question={featureWord(say, key, "title")}
                text={featureWord(say, key, "effect")}
                stay={say("maint.cancel")}
                go={say("maint.switchOff")}
                danger
                busy={saving === key}
                onStay={() => {
                  if (!inFlight.current) setAsked(null);
                }}
                onGo={() => void change(key, false)}
              />
            ) : (
              <Switch
                word={featureWord(say, key, "title")}
                help={help}
                on={enabled}
                why={
                  saving !== null || reading
                    ? say("maint.saving")
                    : unavailable
                      ? help
                      : problem?.status === "unknown"
                        ? say("maint.saveUnknown")
                        : undefined
                }
                onChange={() => {
                  const next = pressSwitch(enabled);
                  if (next.step === "ask") setAsked(key);
                  else void change(key, next.enabled);
                }}
              />
            )}
          </div>
        );
      })}
    </section>
  );
}
