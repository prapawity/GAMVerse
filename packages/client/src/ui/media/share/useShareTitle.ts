import { useEffect } from "react";
import { useWords } from "../../words/useWords";
import { shareTitle, type ShareView } from "./shareView";

/** The title of the browser tab says it too, because the presenter usually looks at another window. */
export function useShareTitle(view: ShareView): void {
  const say = useWords(), word = shareTitle(view), title = word && say(word);
  useEffect(() => {
    if (!title) return;
    const before = document.title;
    document.title = `${title} · ${before}`;
    return () => { document.title = before; };
  }, [title]);
}
