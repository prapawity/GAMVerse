import { Button, Face, Icon, Panel, type IconName } from "../kit";
import { useWords } from "../words/useWords";
import { useFrame, useWishes } from "./frameContext";
import type { AccountTool } from "./frameWishes";

export function ProfileButton() {
  const say = useWords(), wishes = useWishes();
  const picture = useFrame(state => state.me.picture);
  const expanded = useFrame(state => state.open === "profile");
  const name = say("mine.profile");
  return <button type="button" className="f-profile-button" aria-haspopup="dialog" aria-expanded={expanded}
    aria-label={name} onClick={() => wishes.open(expanded ? null : "profile")}>
    {picture ? <Face picture={picture} size="s" /> : <Icon name="person" size="m" />}
  </button>;
}

export function ProfilePanel() {
  const say = useWords(), wishes = useWishes();
  const me = useFrame(state => state.me), account = useFrame(state => state.account);
  const close = () => wishes.open(null);
  const action = (icon: IconName, word: string, tool: AccountTool) =>
    <Button wide="start" icon={icon} word={word} kind={tool === "signOut" ? "danger" : "plain"}
      onPress={() => { close(); wishes.account(tool); }} />;
  return <Panel width="narrow" title={say("mine.profile")} onClose={close}>
    <div className="f-identity">
      {me.picture ? <Face picture={me.picture} state={me.state} /> : <Icon name="person" size="m" />}
      <div><strong>{me.name}</strong><p>@{account.signInName}</p></div>
    </div>
    <div className="f-profile-group">
      <Button wide="start" kind="plain" icon="settings" word={say("settings")} onPress={() => wishes.open("settings")} />
      {action("person", say("account.name"), "name")}
      {action("walk", say("me.changeFigure"), "figure")}
      {action("notes", say("me.notes"), "notes")}
    </div>
    <div className="f-profile-group">
      {action("lock", say("mine.security"), "password")}
      {account.mayInstall && action("download", say("account.install"), "install")}
    </div>
    {action("leave", say("settings.signOut"), "signOut")}
  </Panel>;
}
