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
function ThreePicture({
  renderer: Renderer,
  characterId,
  endpoint,
  label,
  fallbackImage,
  retry,
}: Props & { renderer: Renderer; retry(): void }) {
  const say = useWords(),
    [state, setState] = useState<"loading" | "ready" | "error">("loading");
  return (
    <>
      <div
        className={`character-preview-stage figure-preview-stage${state === "ready" ? " is-ready" : ""}`}
      >
        <Picture source={fallbackImage} label={label} />
        {state !== "error" && (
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
      {state === "loading" && <p role="status">{say("figure.opening3d")}</p>}
      {state === "ready" && <p>{say("figure.turn")}</p>}
      {state === "error" && (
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
          {state.renderer ? (
            <ThreePicture
              key={`${props.characterId}:${props.endpoint}:${state.attempt}`}
              {...props}
              renderer={state.renderer}
              retry={() => void request.open()}
            />
          ) : (
            <>
              <div className="character-preview-stage figure-preview-stage">
                <Picture source={props.fallbackImage} label={props.label} />
              </div>
              {state.phase === "opening" && (
                <p role="status">{say("figure.opening3d")}</p>
              )}
              {state.phase === "error" && (
                <div className="figure-preview-feedback" role="alert">
                  <p>{say("figure.failed3d")}</p>
                  <Button
                    word={say("figure.retry3d")}
                    icon="turn"
                    onPress={() => void request.open()}
                  />
                </div>
              )}
            </>
          )}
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
          { value: "2d", icon: "map", word: say("figure.picture2d") },
          { value: "3d", icon: "eye", word: say("figure.view3d") },
        ]}
      />
    </section>
  );
}
