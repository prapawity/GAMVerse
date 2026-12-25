import { PASSWORD_WORDS } from "./newPassword";

/** Stays until the person closes it, because the other devices have to sign in again. */
export function PasswordChanged({ onClose }: { onClose(): void }) {
  return <><p className="entry-note" role="status">{PASSWORD_WORDS.changed}</p><button type="button" className="lobby-button primary" autoFocus onClick={onClose}>Done</button></>;
}
