import { personSettings } from "../../settings/browserSettings";
import { sayer, type Say } from "./words";

/** The words of this moment, for modules that make a sentence outside of React. A sentence keeps the language in which it was made. */
export const sayNow: Say = (key, ...places) => sayer(personSettings.shown().language)(key, ...places);
