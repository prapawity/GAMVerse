import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";
import { BrandMark } from "../BrandMark";
import { BrandWordmark } from "../BrandWordmark";
import { Icon } from "../kit";
import { useWords } from "../words/useWords";
import { EntrySettings } from "../settings/ScreenSettings";

/** The dark line on top of every page before the office: where I am, and what I need to be able to read the rest. */
export function EntryTop({ children, onSettings }: { children?: ReactNode; onSettings?(): void }) {
  const say = useWords();
  return <header className={`e-top${children ? " is-in" : ""}`}><span className="e-brand"><BrandMark /><BrandWordmark /></span><div className="e-tools">{onSettings ? <button type="button" className="k-btn is-quiet" aria-label={say("settings")} title={say("settings")} onClick={onSettings}><Icon name="settings" /></button> : <EntrySettings />}{children}</div></header>;
}

/** One page of the way in: the dark frame, and one light card with one next step. */
export function EntryPage({ children }: { children: ReactNode }) {
  return <div className="e-page k-area"><EntryTop /><main className="e-middle">{children}</main></div>;
}

interface EntryCardProps {
  className?: string;
  title: string;
  sub?: ReactNode;
  /** More room, for a list or a picture beside the words. */
  wide?: boolean;
  children?: ReactNode;
  /** The buttons at the end. They stay in sight when the card is longer than the window. */
  foot?: ReactNode;
  onSubmit?(): void;
}

/** The sheet with the question of the page. It is a form as soon as something is written on it, so that Enter works. */
export function EntryCard({ title, sub, wide, className, children, foot, onSubmit }: EntryCardProps) {
  const id = useId(), inside = <><div className="e-card-body"><h1 id={id}>{title}</h1>{sub && <p>{sub}</p>}{children}</div>{foot && <footer>{foot}</footer>}</>;
  const look = `e-card${wide ? " is-wide" : ""}${className ? ` ${className}` : ""}`;
  if (!onSubmit) return <section className={look} aria-labelledby={id}>{inside}</section>;
  return <form className={look} noValidate aria-labelledby={id} onSubmit={(event: FormEvent) => { event.preventDefault(); onSubmit(); }}>{inside}</form>;
}

/** What went wrong. It is read out at once and comes into sight, also below a long form. */
export function EntryProblem({ text }: { text: string }) {
  const place = useRef<HTMLParagraphElement>(null);
  useEffect(() => { place.current?.scrollIntoView({ block: "nearest" }); }, [text]);
  return <p ref={place} className="k-problem e-problem" role="alert"><Icon name="warn" />{text}</p>;
}
