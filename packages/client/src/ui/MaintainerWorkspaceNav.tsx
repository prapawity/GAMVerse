import { isSectionClick } from "./maintainer/maintainerView";
import { Icon, type IconName } from "./kit";
import { useWords } from "./words/useWords";
import type { PlainKey } from "./words/words";

export type MaintainerWorkspaceSection =
  "overview" | "offices" | "platform" | "diagnostics";
const SECTIONS: readonly {
  id: MaintainerWorkspaceSection;
  word: PlainKey;
  icon: IconName;
  href: string;
}[] = [
  {
    id: "overview",
    word: "maint.overview",
    icon: "office",
    href: "/maintainer",
  },
  {
    id: "offices",
    word: "maint.officesPeople",
    icon: "people",
    href: "/maintainer/offices",
  },
  {
    id: "platform",
    word: "maint.platform",
    icon: "settings",
    href: "/maintainer/platform",
  },
  {
    id: "diagnostics",
    word: "maint.diagnostics",
    icon: "help",
    href: "/maintainer/diagnostics",
  },
];
export function MaintainerWorkspaceNav({
  section,
  onNavigate,
}: {
  section: MaintainerWorkspaceSection;
  onNavigate(path: string): void;
}) {
  const say = useWords(),
    current = SECTIONS.find((one) => one.id === section)!;
  return (
    <>
      <h1 className="k-heard-only">{say(current.word)}</h1>
      <nav className="mw-nav" aria-label={say("maint.nav")}>
        {SECTIONS.map((item) => (
          <a
            className="k-btn is-quiet mw-nav-link"
            key={item.id}
            href={item.href}
            onClick={(event) => {
              if (!isSectionClick(event)) return;
              event.preventDefault();
              if (section === item.id) return;
              window.history.pushState(null, "", item.href);
              onNavigate(item.href);
            }}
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
