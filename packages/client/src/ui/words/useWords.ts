import { useShownSettings } from "../../settings/browserSettings";
import { sayer, type Say } from "./words";

/** const say = useWords(); say("people.walkTo", { name }) */
export const useWords = (): Say => sayer(useShownSettings().language);
