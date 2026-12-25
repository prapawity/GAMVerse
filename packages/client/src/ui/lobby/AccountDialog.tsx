import { Button } from "../kit";
import type { PwaInstallState } from "../pwa/usePwaInstall";
import { useWords } from "../words/useWords";
import { CalmDialog } from "../workspace/CalmDialog";

interface AccountDialogProps {
  name: string; username: string; maintainer: boolean; install: PwaInstallState;
  /** False: the account has no password, only Google. */
  password: boolean;
  onName(): void; onPassword(): void; onSettings(): void; onSignOut(): void; onClose(): void;
}

/** Everything about me before I am in an office. Each line leads to its own window. */
export function AccountDialog({ name, username, maintainer, install, password, onName, onPassword, onSettings, onSignOut, onClose }: AccountDialogProps) {
  const say = useWords();
  return <CalmDialog title={say("lobby.account")} sub={name === username ? undefined : name} width="narrow" onClose={onClose}>
    <p>{say("mine.signInName", { name: username })}</p>
    <Button wide="start" icon="person" word={say("mine.showName")} onPress={onName} />
    {password && <Button wide="start" icon="lock" word={say("pass.change")} onPress={onPassword} />}
    <Button wide="start" icon="settings" word={say("settings")} onPress={onSettings} />
    {install.canInstall && <Button wide="start" icon="download" word={say("mine.install")} onPress={() => void install.promptInstall()} />}
    {maintainer && <Button wide="start" icon="help" word={say("mine.system")} sub={say("mine.systemHelp")} onPress={() => window.location.assign("/maintainer")} />}
    <Button wide="start" icon="leave" word={say("settings.signOut")} onPress={onSignOut} />
  </CalmDialog>;
}
