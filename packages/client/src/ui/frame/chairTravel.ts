import type { Matter } from "./frameState";
import type { Step } from "./nextStep";

/** Searching is already an active journey; the stop action replaces manual chair controls. */
export function showChairTool(
  matters: readonly Pick<Matter, "kind">[],
): boolean {
  return !matters.some(
    ({ kind }) =>
      kind === "walking" || kind === "walkingTo" || kind === "following",
  );
}

/** The chair state comes from the server, never from a client-side distance estimate. */
export function journeyPresentation(
  name: string | null,
  rolling: boolean,
  person = false,
): Pick<Step, "icon" | "text" | "sub" | "brief" | "main"> {
  const text: Step["text"] = rolling
    ? name
      ? ["step.rollingPlace", { name }]
      : ["step.rolling"]
    : name
      ? [
          person ? "step.walkingTo" : "step.walkingPlace",
          { name },
        ]
      : ["step.walking"];
  return {
    icon: rolling ? "chair" : "walk",
    text,
    sub: [["step.walkingHelp"]],
    brief: { text, sub: [] },
    main: {
      icon: "close",
      word: [rolling ? "step.stopTravel" : "walk.stop"],
      wish: ["stopWalking"],
    },
  };
}
