import { ORIGINAL_HERO_GUILDS, SUPPLIED_ACTIONS } from "@gammyverse/shared";

const FLOURISHES = ["Oath", "Spiral", "Bloom", "Relay", "Lantern", "Crown", "Cascade", "Vault", "Beacon", "Reverie"];
const THEMES = ["Ember", "Gale", "Twilight", "Moonlight", "Crystal", "River", "Copper", "Aurora", "Cloud"];

const ORIGINAL_MOVE_NAMES: Readonly<Record<string, string>> = Object.fromEntries(ORIGINAL_HERO_GUILDS.flatMap(([, members], theme) =>
  Object.keys(members).map((id, variant) => [id, THEMES[theme] + " " + FLOURISHES[variant]])));


/** What a member of the cast is known for: shown in the picker for the dance of their own. Ids are saved and older than the people. */
export const SIGNATURE_MOVE_NAMES: Readonly<Record<string, string>> = {
  ...SUPPLIED_ACTIONS,
  ...ORIGINAL_MOVE_NAMES,
  // Harbour
  "character-hero-rocco": "Lantern sweep", "character-anime-zoro": "Three-knife fillet", "character-anime-nami": "Bubble burst",
  "character-anime-sanji": "Deck-scrub kick", "character-anime-robin": "Shell bloom", "character-anime-usopp": "Signal rocket",
  "character-anime-chopper": "Pincer pounce", "character-anime-franky": "Heave-ho haul", "character-anime-brook": "Harbour waltz",
  "character-anime-jinbe": "Lagoon wave",
  // Mountain post
  "character-hero-kaze": "Kite whirl", "character-anime-sasuke": "Goat-bell dash", "character-anime-sakura": "Herb-garden stomp",
  "character-anime-kakashi": "Summit spark", "character-anime-hinata": "Double fleece bounce", "character-anime-itachi": "Slalom flare",
  "character-anime-gaara": "Honey swarm", "character-anime-minato": "Quick tea relay", "character-anime-jiraiya": "Loom spiral",
  "character-anime-rock-lee": "Timber twirl",
  // Night market
  "character-hero-sora": "Twin stars meet", "character-anime-sukuna": "Card cut", "character-anime-yuji": "Thunder drumroll",
  "character-anime-megumi": "Lantern parade", "character-anime-nobara": "Moonlight flutter", "character-anime-yuta": "Fiddle encore",
  "character-anime-maki": "Vanishing ribbon", "character-anime-nanami": "Noodle pull", "character-anime-toji": "Juggler's cascade",
  "character-anime-mahito": "Midnight pounce",
  // Winter court
  "character-hero-ren": "Snow-plough arc", "character-anime-rukia": "Figure eight", "character-anime-byakuya": "Sleigh-bell flurry",
  "character-anime-renji": "Belly slide", "character-anime-toshiro": "Icing swirl", "character-anime-kenpachi": "Frost crown",
  "character-anime-uryu": "Toy-rocket rain", "character-anime-orihime": "Polar hug", "character-anime-aizen": "High-note shimmer",
  "character-anime-yoruichi": "Candle flare",
  // Forest
  "character-anime-tanjiro": "Acorn cascade", "character-anime-nezuko": "Trail kick", "character-anime-zenitsu": "Spore flash",
  "character-anime-inosuke": "Wild-root rush", "character-anime-rengoku": "Foxfire whirl", "character-anime-giyu": "Quiet meadow hop",
  "character-anime-shinobu": "Quill dance", "character-anime-mitsuri": "Lucky-spot spiral", "character-anime-tengen": "Honey-pot boom",
  "character-anime-muichiro": "Forest fog",
  // Town
  "character-anime-saitama": "Special delivery", "character-anime-genos": "Fire-hose blast", "character-anime-tatsumaki": "Flour whirlwind",
  "character-anime-fubuki": "Petal storm", "character-anime-king": "Steady hammer", "character-anime-garou": "Quick bandage",
  "character-anime-mumen-rider": "Clockwork spin", "character-anime-speed-o-sound-sonic": "Paint splash", "character-anime-bang": "Wrench whirl",
  "character-anime-atomic-samurai": "Chalk flourish",
  // Quarry
  "character-aot-eren": "Pickaxe spark", "character-aot-mikasa": "Facet cut", "character-aot-armin": "Headlamp signal",
  "character-aot-levi": "Potter's spin", "character-aot-erwin": "Stone-dust charge", "character-aot-hange": "X marks the spot",
  "character-aot-attack-titan": "Moss fist", "character-aot-colossal-titan": "Steam vent", "character-aot-armored-titan": "Crystal charge",
  "character-aot-female-titan": "Sand kick",
  // Sky and stars
  "character-anime-goku": "Rocket launch", "character-anime-vegeta": "Battery overload", "character-anime-gohan": "Friendly beam",
  "character-anime-piccolo": "Spotlight solo", "character-anime-krillin": "Barrel roll", "character-anime-trunks": "Moonrise",
  "character-anime-bulma": "Pocket gadget", "character-anime-frieza": "Sunbeam salute", "character-anime-android-18": "Booster test",
  "character-anime-cell": "Dino roar",
  // On their own
  "character-hero-yami": "Shadow step", "character-hero-gou": "Ground breaker",
};
