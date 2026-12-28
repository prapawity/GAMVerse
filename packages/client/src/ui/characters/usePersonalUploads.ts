import { useEffect, useRef, useState } from "react";
import { CHARACTER_MODEL_MAX_BYTES, CHARACTER_MODEL_SIZE_ERROR } from "@gammyverse/shared";
import { plainText, requestJson } from "../entry/plainRequest";
import { requestSignal } from "../entry/requestSignal";
import { sayNow } from "../words/sayNow";
import { serverText } from "../words/serverText";
import type { PersonalAvatarModel } from "./FigureDialog";
import type { PersonalUploads } from "./PersonalUploads";
import type { FigureId } from "./figureDetails";

const UPLOAD_TIMEOUT_MS = 120_000;

async function upload(url: string, file: File, signal: AbortSignal) {
  if (!file.name.toLowerCase().endsWith(".glb")) throw new Error(sayNow("figure.notGlb"));
  if (file.size > CHARACTER_MODEL_MAX_BYTES) throw new Error(serverText(CHARACTER_MODEL_SIZE_ERROR));
  if (await file.slice(0, 4).text() !== "glTF") throw new Error(sayNow("figure.badFile"));
  const limited = requestSignal(UPLOAD_TIMEOUT_MS, signal);
  try {
    const response = await fetch(url, {
      method: "POST", credentials: "include", body: file, signal: limited.signal,
      headers: { "Content-Type": "application/octet-stream", "X-Model-Name-Encoded": encodeURIComponent(file.name) },
    });
    const result = await response.json() as { model?: PersonalAvatarModel; error?: string };
    if (!response.ok || !result.model) throw new Error(result.error ? serverText(result.error) : sayNow("figure.notAdded"));
    return result.model;
  } finally { limited.done(); }
}

export function usePersonalUploads(endpoint: string, username: string | undefined, current: FigureId | null | undefined, choose: (id: FigureId) => void): PersonalUploads {
  const url = endpoint + "/auth/models";
  const [own, setOwn] = useState<PersonalAvatarModel[]>([]);
  const [ownError, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"list" | "upload" | "remove" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const session = useRef<AbortController | null>(null);

  useEffect(() => {
    setError(null);
    setOwn([]);
    if (!username) return;
    const controller = new AbortController();
    session.current = controller;
    const { signal } = controller;
    setPending("list");
    const failure = sayNow("figure.notLoaded");
    void requestJson<{ models: PersonalAvatarModel[] }>(url, { signal, failure })
      .then(({ models }) => { if (!signal.aborted) setOwn(models); })
      .catch(cause => { if (!signal.aborted) setError(plainText(cause, failure)); })
      .finally(() => { if (!signal.aborted) setPending(null); });
    return () => { controller.abort(); session.current = null; };
  }, [url, username, attempt]);

  return {
    own, ownError, ownBusy: pending === "list" || pending === "remove", adding: pending === "upload",
    onRetry: () => { if (!pending) setAttempt(value => value + 1); },
    async onAdd(event) {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      const signal = session.current?.signal;
      if (!file || !signal || pending) return;
      setPending("upload");
      setError(null);
      try {
        const model = await upload(url, file, signal);
        if (signal.aborted) return;
        setOwn(models => [...models, model]);
        choose(model.id);
      } catch (cause) {
        if (!signal.aborted) setError(plainText(cause, sayNow("figure.notAdded")));
      } finally {
        if (!signal.aborted) setPending(null);
      }
    },
    async onRemove(model) {
      const signal = session.current?.signal;
      if (!signal || pending) return;
      if (model.id === current) return setError(sayNow("figure.inUse"));
      setPending("remove");
      setError(null);
      const failure = sayNow("figure.notRemoved");
      try {
        await requestJson(url + "/" + encodeURIComponent(model.id), { method: "DELETE", signal, failure });
        if (!signal.aborted) setOwn(models => models.filter(entry => entry.id !== model.id));
      } catch (cause) {
        if (!signal.aborted) setError(plainText(cause, failure));
      } finally {
        if (!signal.aborted) setPending(null);
      }
    },
  };
}
