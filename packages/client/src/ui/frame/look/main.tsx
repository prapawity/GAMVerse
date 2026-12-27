/**
 * For people who build screens: the whole frame over a still picture of the map, in every state, with invented people and no server.
 * Open /frame.html?state=talk&lang=en&text=150&light=evening of the development server. It is not part of the finished app.
 */
import { createRoot } from "react-dom/client";
import { personSettings, startPersonSettings } from "../../../settings/browserSettings";
import "../../styles.css";
import "../../theme/fonts.css";
import "../../kit/tokens.css";
import "../../kit/parts.css";
import "../frame.css";
import "../../office/office.css";
import "./look.css";
import { measureHud } from "./measureHud";
import { Look } from "./Look";
import { STATES, type StateName } from "./states";

interface Asked { state?: string | null; lang?: string | null; text?: number; light?: string | null }
declare global { interface Window { measureHud: typeof measureHud; look?: (asked: Asked) => void } }
const root = createRoot(document.getElementById("root")!);
window.measureHud = measureHud;
let shown = 0;
/** Also for the script that measures every state: it changes the picture without loading the page again. */
window.look = ({ state, lang, text, light }) => {
  personSettings.change({ language: lang === "en" ? "en" : "th", letters: text === 150 || text === 125 ? text : 100, light: light === "evening" ? "evening" : "day" });
  root.render(state && state in STATES ? <Look key={shown += 1} name={state as StateName} /> : <ul>{Object.keys(STATES).map((name) => <li key={name}><a href={`?state=${name}`}>{name}</a></li>)}</ul>);
};
startPersonSettings();
const asked = new URLSearchParams(location.search);
window.look({ state: asked.get("state") ?? "desk", lang: asked.get("lang"), text: Number(asked.get("text")), light: asked.get("light") });
