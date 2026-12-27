import { useState, type Ref } from "react";
import { PASSWORD_MAX_CHARACTERS } from "@gammyverse/shared";
import { Button, Icon, TextField } from "../kit";
import { useWords } from "../words/useWords";

type Props = { label: string; value: string; onChange(value: string): void; autoComplete: "current-password" | "new-password"; help?: string; inputRef?: Ref<HTMLInputElement>; iconOnly?: boolean };

/** Every place where somebody types a password looks and works the same. */
export function PasswordField({ autoComplete, iconOnly = false, ...rest }: Props) {
  const say = useWords(), [visible, setVisible] = useState(false), words = [say("entry.showPassword"), say("who.hidePassword")] as const;
  const visibilityLabel = say(visible ? "auth.hidePassword" : "auth.showPassword");
  return <TextField {...rest} type={visible ? "text" : "password"} autoComplete={autoComplete} exact maxLength={PASSWORD_MAX_CHARACTERS}
    after={iconOnly ? <button type="button" className="auth-password-toggle" aria-label={visibilityLabel} aria-pressed={visible} title={visibilityLabel} onClick={() => setVisible((shown) => !shown)}><Icon name="eye" off={visible} /><span className="auth-icon-hint" aria-hidden="true">{visibilityLabel}</span></button>
      : <Button kind="plain" icon="eye" off={visible} word={words[visible ? 1 : 0]} words={words} onPress={() => setVisible((shown) => !shown)} />} />;
}
