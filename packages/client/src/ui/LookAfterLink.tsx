const WORDS = { title: "Look after the system", hint: "Accounts, offices and switches for everybody" };

/** The way to the platform pages for the people who have the right to them. Nobody else sees it. */
export function LookAfterLink({ role }: { role: "user" | "maintainer" }) {
  return role === "maintainer" && <section className="user-settings-section"><a className="settings-menu-row" href="/maintainer"><span><strong>{WORDS.title}</strong><small>{WORDS.hint}</small></span><span aria-hidden="true">›</span></a></section>;
}
