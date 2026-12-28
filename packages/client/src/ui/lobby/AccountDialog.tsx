import { useState } from "react";
import { SignInMethods } from "../auth/SignInMethods";
import type { SettingsReturn } from "../auth/settingsReturn";
import { PasswordForm } from "../entry/PasswordForm";
import { Button, Choice, Icon } from "../kit";
import type { PwaInstallState } from "../pwa/usePwaInstall";
import { useWords } from "../words/useWords";
import { CalmDialog } from "../workspace/CalmDialog";
import { ProfileForm } from "../workspace/ProfileForm";

export type AccountPart = "profile" | "account";
interface Props<User> {
  part: AccountPart;
  onPart(part: AccountPart): void;
  endpoint: string;
  username: string;
  nickname: string | null;
  maintainer: boolean;
  install: PwaInstallState;
  returned: SettingsReturn | null;
  onStatus(status: { hasPassword: boolean } | null): void;
  onSaved(nickname: string | null): void;
  onChanged(user: User): void;
  onReauth(): void;
  onSignOut(): void;
  onClose(): void;
}

export function AccountDialog<User>(props: Props<User>) {
  const say = useWords();
  const { part, endpoint, username, nickname, install, returned } = props;
  const [changing, setChanging] = useState(false);
  return <CalmDialog variant="account" title={say("lobby.account")} onClose={props.onClose}>
    <Choice<AccountPart> look="tabs" name={say("lobby.account")} value={part}
      onChoose={next => { if (next !== part) { setChanging(false); props.onPart(next); } }}
      answers={[{ value: "profile", word: say("mine.profile") }, { value: "account", word: say("mine.security") }]} />
    <div hidden={part !== "profile"} className="preference-content preference-profile">
      <div className="account-identity">
        <span className="account-avatar"><Icon name="person" /></span>
        <div><strong>{username}</strong><span>{say(props.maintainer ? "manage.role.maintainer" : "manage.role.user")}</span></div>
      </div>
      <ProfileForm endpoint={endpoint} nickname={nickname} onSaved={props.onSaved} />
      {install.canInstall && <Button wide="start" kind="plain" icon="download" word={say("mine.install")} onPress={() => void install.promptInstall()} />}
      <div className="account-exit">
        <Button wide="start" kind="plain" icon="leave" word={say("settings.signOut")} onPress={props.onSignOut} />
      </div>
    </div>
    {part === "account" && <div className="preference-content preference-account">
      {changing
        ? <PasswordForm<User> endpoint={endpoint} username={username} onChanged={props.onChanged} onClose={() => setChanging(false)} />
        : <SignInMethods onPassword={() => setChanging(true)} endpoint={endpoint} onStatus={props.onStatus}
            onReauth={props.onReauth} notice={returned?.notice ?? null} initialError={returned?.error ?? null} />}
    </div>}
  </CalmDialog>;
}
