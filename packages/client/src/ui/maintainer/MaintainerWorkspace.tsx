import type { ReactNode } from "react";
import { officeCreationReason } from "./maintainerView";
import { Button } from "../kit";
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

interface Props {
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
        <MaintainerWorkspaceNav section={section} />
        {section === "overview" && (
          <>
            <MaintainerSystemPanel endpoint={endpoint} />
            <nav className="mw-grid" aria-label={say("maint.nav")}>
              <a className="k-btn is-quiet" href="/maintainer/offices">
                {say("maint.officesPeople")}
              </a>
              <a className="k-btn is-quiet" href="/maintainer/platform">
                {say("maint.platform")}
              </a>
            </nav>
          </>
        )}
        {section === "platform" && (
          <MaintainerSystemPanel
            endpoint={endpoint}
            view="platform"
            onOfficeCreationChange={onOfficeCreationChange}
          />
        )}
        {section === "diagnostics" && (
          <MaintainerDiagnosticsPanel endpoint={endpoint} />
        )}
        {section === "offices" && (
          <>
            <section className="mw-panel">
              <div className="mw-heading">
                <p>{say("maint.directoryHelp")}</p>
                <Button
                  icon="plus"
                  word={say("maint.newOffice")}
                  why={officeCreationReason(say, creation)}
                  busy={busy}
                  onPress={onCreate}
                />
              </div>
            </section>
            <LobbyDirectory {...directory} />
          </>
        )}
        {error && (
          <p className="mw-feedback" role="alert">
            {serverText(error)}
          </p>
        )}
      </div>
    </main>
  );
}
