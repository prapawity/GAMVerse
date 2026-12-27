import {
  Component,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { CharacterPreview3D as PreviewRenderer } from "../../world/CharacterPreview3D";
import { Button, Choice, Icon } from "../kit";
import { useWords } from "../words/useWords";
import { PreviewRequest } from "./previewRequest";

type Renderer = typeof PreviewRenderer;
const loadPreview = () =>
  import("../../world/CharacterPreview3D").then(
    (module) => module.CharacterPreview3D,
  );
type Props = {
  characterId: string;
  endpoint: string;
  label: string;
  fallbackImage: string | null;
  children?: ReactNode;
};

class RendererBoundary extends Component<
  { children: ReactNode; onError(): void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Picture({ source, label }: { source: string | null; label: string }) {
  const say = useWords();
  return (
    <div
      className="figure-preview-picture"
      role="img"
      aria-label={source ? label : say("figure.generalPreview")}
    >
      {source ? (
        <img src={source} alt="" />
      ) : (
        <>
          <Icon name="person" size="l" />
          <span>{say("figure.generalPreview")}</span>
        </>
      )}
    </div>
  );
}
const SLOW_PREVIEW_MS = 8000;

function LoadingNotice() {
  const say = useWords();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_PREVIEW_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <p className="figure-preview-loading" role="status">
      {say(slow ? "figure.slow3d" : "figure.opening3d")}
    </p>
  );
}

function PreviewStage({
  phase,
  renderer: Renderer,
  characterId,
  endpoint,
  label,
  fallbackImage,
  retry,
}: Props & { phase: "picture" | "opening" | "loaded" | "error"; renderer: Renderer | null; retry(): void }) {
  const say = useWords(),
    [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const loading = phase === "opening" || (phase === "loaded" && state === "loading");
  return (
    <>
      <div
        aria-busy={loading}
        className={`character-preview-stage figure-preview-stage${state === "ready" ? " is-ready" : ""}`}
      >
        <Picture source={fallbackImage} label={label} />
        {Renderer && state !== "error" && (
          <div className="figure-preview-engine">
            <RendererBoundary onError={() => setState("error")}>
              <Renderer
                characterId={characterId}
                endpoint={endpoint}
                label={label}
                fallbackImage={fallbackImage}
                onStateChanged={setState}
              />
            </RendererBoundary>
          </div>
        )}
      </div>
      {loading && <LoadingNotice />}
      {state === "ready" && <p className="figure-preview-hint">{say("figure.turn")}</p>}
      {(phase === "error" || state === "error") && (
        <div className="figure-preview-feedback" role="alert">
          <p>{say("figure.failed3d")}</p>
          <Button word={say("figure.retry3d")} icon="turn" onPress={retry} />
        </div>
      )}
    </>
  );
}

/** A 2D picture until its owner explicitly chooses 3D. A new dialog starts in 2D again. */
export function CharacterPreview(props: Props) {
  const say = useWords(),
    [request] = useState(() => new PreviewRequest(loadPreview));
  const state = useSyncExternalStore(
    request.subscribe,
    request.read,
    request.read,
  );
  useEffect(() => () => request.picture(), [request]);
  return (
    <section className="figure-preview" aria-label={props.label}>
      <div className="figure-preview-summary">
        <div className="figure-preview-view">
          <PreviewStage
            key={`${props.characterId}:${props.endpoint}:${state.attempt}:${state.view}`}
            {...props}
            phase={state.phase}
            renderer={state.renderer}
            retry={() => void request.open()}
          />
        </div>
        {props.children && (
          <div className="figure-preview-copy">{props.children}</div>
        )}
      </div>
      <Choice<"2d" | "3d">
        name={say("figure.previewKind")}
        look="tabs"
        value={state.view}
        onChoose={(view) => {
          if (view === "2d") request.picture();
          else if (state.view !== "3d") void request.open();
        }}
        answers={[
          { value: "2d", word: "2D" },
          { value: "3d", word: "3D" },
        ]}
      />
    </section>
  );
}
