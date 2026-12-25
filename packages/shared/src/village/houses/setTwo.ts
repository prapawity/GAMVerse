import type { HouseDesign } from "../designTypes.js";
import { SUNFLOWER_HOUSE } from "./sunflower.js";

export const HOUSES_TWO: readonly HouseDesign[] = [{ ...SUNFLOWER_HOUSE, id: "harbour", name: { en: "Harbour house", th: "บ้านท่าเรือ" }, colour: "#2f6da8", look: { floor: ["parquet"], wall: ["wainscot", "#4f86b8"], outside: ["siding", "#5b93c4"] } }];
