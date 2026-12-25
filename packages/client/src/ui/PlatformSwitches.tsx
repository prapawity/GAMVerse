import { useState } from "react";
import { plainText } from "./entry/plainRequest";
import { EntryWaitLine } from "./entry/EntryWaitLine";
import { Question } from "./entry/Question";
import { usePatientLoad } from "./entry/usePatientLoad";
import { FEATURE_SWITCHES, pressSwitch, readPlatformFeatures, setPlatformFeature, SWITCH_WORDS as WORDS, switchedText, switchState, type PlatformFeatureKey, type PlatformFeatures } from "./workspace/platformFeatureSwitch";

/** Switches for all offices. Switching off asks first and says what it does to people; every change can be taken back. */
export function PlatformSwitches({ endpoint, onOfficeCreationChange }: { endpoint: string; onOfficeCreationChange?: (enabled: boolean) => void }) {
  const [features, setFeatures] = useState<PlatformFeatures | null>(null);
  const [asked, setAsked] = useState<PlatformFeatureKey | null>(null), [saving, setSaving] = useState<PlatformFeatureKey | null>(null);
  const [changed, setChanged] = useState<{ key: PlatformFeatureKey; enabled: boolean } | null>(null), [problem, setProblem] = useState<string | null>(null);
  const loading = usePatientLoad("switches", (signal) => readPlatformFeatures(endpoint, { signal }), setFeatures, WORDS.notLoaded);
  const change = async (key: PlatformFeatureKey, enabled: boolean) => {
    if (saving) return;
    setSaving(key); setProblem(null); setChanged(null);
    try {
      const result = await setPlatformFeature(endpoint, key, enabled);
      setFeatures(result); setChanged({ key, enabled });
      if (key === "officeCreation") onOfficeCreationChange?.(result.officeCreation);
    } catch (cause) { setProblem(plainText(cause, WORDS.notSaved)); }
    finally { setSaving(null); setAsked(null); }
  };
  if (!features) return <EntryWaitLine state={loading.state} label="Reading the switches…" onTryNow={loading.tryNow} />;
  return <section className="maintainer-feature-toggles" aria-label="Switches for all offices">
    {changed && <div className="entry-notice" role="status"><p>{switchedText(changed.key, changed.enabled)}</p><div className="entry-buttons"><button type="button" onClick={() => void change(changed.key, !changed.enabled)}>{WORDS.undo}</button></div></div>}
    {problem && <p className="entry-problem" role="alert">{problem}</p>}
    {(Object.keys(FEATURE_SWITCHES) as PlatformFeatureKey[]).map((key) => {
      const { title, effect } = FEATURE_SWITCHES[key], enabled = features[key] === true;
      const unavailable = typeof features[key] !== "boolean" || key === "googleSignIn" && features.googleConfigured === false && !enabled;
      return <div className="maintainer-feature-row" key={key}><span><strong>{title}</strong><small>{switchState(features, key)}</small></span>
        {asked !== key && <button type="button" role="switch" aria-checked={enabled} aria-label={title} disabled={unavailable || saving !== null} onClick={() => { setProblem(null); const next = pressSwitch(enabled); if (next.step === "ask") setAsked(key); else void change(key, next.enabled); }}>{saving === key ? WORDS.saving : enabled ? "Switch off" : "Switch on"}</button>}
        {asked === key && <Question text={effect} action={`Switch off for everybody`} danger busy={saving === key} cancel={WORDS.cancel} onCancel={() => setAsked(null)} onConfirm={() => void change(key, false)} />}
      </div>;
    })}
  </section>;
}
