/** What "Close" and Esc do while a room is furnished. ask: unsaved work, so the question comes. keep: the question is there already, and closing it throws nothing away. */
export const closeFurnishing = ({ changed }: { readonly changed: boolean }, asking: boolean): "ask" | "keep" | "stop" => asking ? "keep" : changed ? "ask" : "stop";
