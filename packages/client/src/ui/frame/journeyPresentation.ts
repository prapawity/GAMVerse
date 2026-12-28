import type { Step } from "./nextStep";

export function journeyPresentation(
  name: string | null,
  mounted: boolean,
  person = false,
): Pick<Step, "icon" | "text" | "sub" | "brief" | "main"> {
  const text: Step["text"] = mounted
    ? name
      ? ["step.mountedPlace", { name }]
      : ["step.mounted"]
    : name
      ? [
          person ? "step.walkingTo" : "step.walkingPlace",
          { name },
        ]
      : ["step.walking"];
  return {
    icon: mounted ? "pin" : "walk",
    text,
    sub: [["step.walkingHelp"]],
    brief: { text, sub: [] },
    main: {
      icon: "close",
      word: [mounted ? "step.stopTravel" : "walk.stop"],
      wish: ["stopWalking"],
    },
  };
}
