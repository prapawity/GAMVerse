import { Icon, type IconName } from "./kit";
import { useWords } from "./words/useWords";
import type { PlainKey } from "./words/words";
import "./maintainer/maintainer.css";

export type MaintainerWorkspaceSection =
  "overview" | "offices" | "platform" | "diagnostics";
const SECTIONS: readonly {
  id: MaintainerWorkspaceSection;
  word: PlainKey;
  help: PlainKey;
  icon: IconName;
  href: string;
}[] = [
  {
    id: "overview",
    word: "maint.overview",
    help: "maint.overviewHelp",
    icon: "office",
    href: "/maintainer",
  },
  {
    id: "offices",
    word: "maint.officesPeople",
    help: "maint.officesHelp",
    icon: "people",
    href: "/maintainer/offices",
  },
  {
    id: "platform",
    word: "maint.platform",
    help: "maint.platformHelp",
    icon: "settings",
    href: "/maintainer/platform",
  },
  {
    id: "diagnostics",
    word: "maint.diagnostics",
    help: "maint.diagnosticsHelp",
    icon: "help",
    href: "/maintainer/diagnostics",
  },
];
export function MaintainerWorkspaceNav({
  section,
}: {
  section: MaintainerWorkspaceSection;
}) {
  const say = useWords(),
    current = SECTIONS.find((one) => one.id === section)!;
  return (
    <>
      <header className="mw-heading">
        <div>
          <h1>{say(current.word)}</h1>
          <p>{say(current.help)}</p>
        </div>
        <a className="k-btn is-quiet" href="/">
          {say("maint.backOffices")}
        </a>
      </header>
      <nav className="mw-nav" aria-label={say("maint.nav")}>
        {SECTIONS.map((item) => (
          <a
            className="k-btn is-quiet"
            key={item.id}
            href={item.href}
            aria-current={section === item.id ? "page" : undefined}
          >
            <Icon name={item.icon} />
            <span>{say(item.word)}</span>
          </a>
        ))}
      </nav>
    </>
  );
}
