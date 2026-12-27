import { Activity, useEffect, useState, type ReactNode } from "react";
import { officeCreationReason } from "./maintainerView";
import { IconButton } from "../kit/IconButton";
import {
  MaintainerWorkspaceNav,
  type MaintainerWorkspaceSection,
} from "../MaintainerWorkspaceNav";
import { MaintainerSystemPanel } from "../MaintainerSystemPanel";
import { MaintainerDiagnosticsPanel } from "../diagnostics/MaintainerDiagnosticsPanel";
import {
  LobbyDirectory,
  type LobbyDirectoryProps,
} from "../lobby/LobbyDirectory";
import { serverText } from "../words/serverText";
import { useWords } from "../words/useWords";

/** Defer first render, then preserve local state while inactive effects are disconnected. */
function Section({ active, children }: { active: boolean; children: ReactNode }) {
  const [visited, setVisited] = useState(active);
  useEffect(() => { if (active) setVisited(true); }, [active]);
  if (!active && !visited) return null;
  return <Activity mode={active ? "visible" : "hidden"}>{children}</Activity>;
}

interface Props {
  onNavigate(path: string): void;
  section: MaintainerWorkspaceSection;
  allowed: boolean;
  endpoint: string;
  notice?: ReactNode;
  error: string | null;
  directory: LobbyDirectoryProps;
  creation: boolean | null;
  busy: boolean;
  onCreate(): void;
  onOfficeCreationChange(enabled: boolean): void;
}
/** Mount privileged views only after account access is known. HTTP actions keep their own server role checks. */
export function MaintainerWorkspace({
  section,
  onNavigate,
  allowed,
  endpoint,
  notice,
  error,
  directory,
  creation,
  busy,
  onCreate,
  onOfficeCreationChange,
}: Props) {
  const say = useWords();
  if (!allowed)
    return (
      <main className="maintainer-workspace">
        <section className="mw-panel">
          <h1>{say("maint.denied")}</h1>
          <p>{say("maint.deniedHelp")}</p>
          <a className="k-btn is-quiet" href="/">
            {say("maint.backOffices")}
          </a>
        </section>
      </main>
    );
  return (
    <main className="maintainer-workspace">
      <div className="mw-page-content">
        {notice}
        <MaintainerWorkspaceNav section={section} onNavigate={onNavigate} />
        <Section active={section === "overview"}><MaintainerSystemPanel endpoint={endpoint} /></Section>
        <Section active={section === "platform"}>
          <MaintainerSystemPanel
            endpoint={endpoint}
            view="platform"
            onOfficeCreationChange={onOfficeCreationChange}
          />
        </Section>
        <Section active={section === "diagnostics"}>
          <MaintainerDiagnosticsPanel endpoint={endpoint} />
        </Section>
        <Section active={section === "offices"}>
          <LobbyDirectory {...directory} createAction={
            <IconButton
              icon="plus"
              word={officeCreationReason(say, creation) ?? say("maint.newOffice")}
              busy={busy || creation !== true}
              onPress={onCreate}
            />
          } />
        </Section>
        {error && (
          <p className="mw-feedback" role="alert">
            {serverText(error)}
          </p>
        )}
      </div>
    </main>
  );
}
