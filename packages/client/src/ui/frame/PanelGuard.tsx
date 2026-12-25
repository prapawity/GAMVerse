import { Component, createElement, type ErrorInfo, type ReactNode } from "react";
import { Panel, StateNote } from "../kit";
import { useWords } from "../words/useWords";

/** A panel that breaks closes alone: the map, the mic and the talk go on. Give it the name of the panel as key, so that the next one begins afresh. */
export class PanelGuard extends Component<{ readonly onClose: () => void; readonly children: ReactNode }, { readonly broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError(): { readonly broken: boolean } { return { broken: true }; }
  override componentDidCatch(error: unknown, { componentStack }: ErrorInfo): void { console.error("A panel broke", error, componentStack); }
  override render(): ReactNode { return this.state.broken ? createElement(BrokenPanel, { onClose: this.props.onClose }) : this.props.children; }
}

function BrokenPanel({ onClose }: { onClose(): void }) {
  const say = useWords();
  return <Panel title={say("state.failed")} onClose={onClose}><StateNote state="failed" /></Panel>;
}
