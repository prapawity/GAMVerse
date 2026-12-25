/** For people who build screens: every part in every state. Open /kit.html of the development server. It is not part of the finished app. */
import { createRoot } from "react-dom/client";
import { startPersonSettings } from "../../../settings/browserSettings";
import "../../styles.css";
import "../../theme/fonts.css";
import "../../theme/retroNebula.css";
import "../tokens.css";
import "../parts.css";
import "./gallery.css";
import { Gallery } from "./Gallery";

startPersonSettings();
createRoot(document.getElementById("root")!).render(<Gallery />);
