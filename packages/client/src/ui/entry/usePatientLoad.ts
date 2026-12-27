import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PatientLoad, type PatientState } from "./patientLoad";

const NOT_STARTED: PatientState = { phase: "loading", slow: false };

/** Loads again for every new key; null loads nothing. The network coming back is worth a try at once. */
export function usePatientLoad<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>, onDone: (value: T) => void, failure: string, watch?: (patient: PatientLoad<T>) => () => void): { state: PatientState; tryNow(): void } {
  const latest = useRef({ load, onDone, failure });
  latest.current = { load, onDone, failure };
  const [patient] = useState(() => new PatientLoad<T>({ get failure() { return latest.current.failure; }, load: (signal) => latest.current.load(signal), onDone: (value) => latest.current.onDone(value) }));
  const started = useRef<string | null>(null);
  useEffect(() => {
    started.current = key;
    if (key === null) return;
    if (watch) return watch(patient);
    patient.start();
    window.addEventListener("online", patient.tryNow);
    return () => { window.removeEventListener("online", patient.tryNow); patient.stop(); };
  }, [key, patient, watch]);
  const state = useSyncExternalStore(patient.subscribe, patient.read);
  return { state: started.current === key ? state : NOT_STARTED, tryNow: patient.tryNow };
}
