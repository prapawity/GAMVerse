import { member, SKIN, type CastGroup } from "./castMember.js";

// Colleagues of every age and place. Each has one thing by which you know them from afar: a hat, hair with a shape of its
// own, or one strong colour. Ids are saved and older than these people.

/** The first people of the picker. */
const TEAM: CastGroup = {
  "character-female-a": member("Mia · Office host", {
    skin: SKIN.peach, eyes: "#2f7d5a", lashes: true, hair: "#7a3f22", hairStyle: "bob", top: "#e0523c", topStyle: "cardigan", trim: "#fff3dc", legs: "#33447c",
    shoes: "#6b3a26",
  }),
  "character-female-b": member("Nok · Barista", {
    skin: SKIN.honey, lashes: true, hair: "#33222f", hairStyle: "bun", ribbon: "#e8a524", top: "#fbf0d8", topStyle: "apron", trim: "#2a6b4a", legs: "#4a2f3c",
    shoes: "#6b3a26",
  }),
  "character-female-c": member("Amara · Project lead", {
    skin: SKIN.deep, lashes: true, hair: "#2b1d2c", hairStyle: "buns", hat: "band", hatColour: "#1fa89c", top: "#c02f6b", topStyle: "jacket", trim: "#fff3dc",
    legs: "#33447c", shoes: "#e8a020", neck: "necklace", extra: "#e0523c",
  }),
  "character-female-d": member("Grandma Elin", {
    skin: SKIN.fair, eyes: "#3f7fc0", hair: "#cfc6e4", hairStyle: "bun", ribbon: "#b8305c", face: "round-glasses", frame: "#c0392f", top: "#7a3f9c", topStyle: "cardigan",
    trim: "#ffe9b0", legs: "#b8305c", bottom: "skirt", shoes: "#6b3a26",
  }),
  "character-female-e": member("Suda · Designer", {
    skin: SKIN.tan, lashes: true, hair: "#241a2e", hairStyle: "pixie", hat: "beret", hatColour: "#c92f45", top: "#fbf0d8", topStyle: "stripes", trim: "#2c3a6b",
    legs: "#e8a020", bottom: "skirt", shoes: "#c92f45",
  }),
  "character-female-f": member("Farah · Accountant", {
    skin: SKIN.amber, lashes: true, hair: "#33222f", hairStyle: "short", hat: "hijab", hatColour: "#1c8c86", hatTrim: "#f0b83a", top: "#8c2f6b", topStyle: "tunic",
    trim: "#f0b83a", legs: "#3a2f5c", shoes: "#6b3a26",
  }),
  "character-male-a": member("Ben · Programmer", {
    skin: SKIN.peach, hair: "#5a3322", hairStyle: "messy", hat: "headset", hatColour: "#3fc0d8", face: "stubble", top: "#2f66b8", topStyle: "hoodie", legs: "#3b3548",
    shoes: "#fbf4e4",
  }),
  "character-male-b": member("Kofi · Help desk", {
    skin: SKIN.deep, hair: "#241a2a", hairStyle: "buzz", face: "glasses", frame: "#fff3dc", top: "#ef7a24", topStyle: "shirt", legs: "#2f3f6e", shoes: "#fbf4e4",
    neck: "lanyard", extra: "#2f66b8",
  }),
  "character-male-c": member("Somchai · Gardener", {
    skin: SKIN.tan, hair: "#d8d0dc", hairStyle: "short", hat: "straw", hatColour: "#c0392f", face: "moustache", top: "#3a5a9c", topStyle: "overalls", trim: "#c0392f",
    legs: "#3a5a9c", shoes: "#5a7a2c",
  }),
  "character-male-d": member("Oskar · Sales", {
    skin: SKIN.fair, eyes: "#3f7fc0", hair: "#e6ad45", hairStyle: "side", top: "#2c3a72", topStyle: "suit", legs: "#2c3a72", shoes: "#6b3a26", neck: "tie",
    extra: "#d8392f",
  }),
  "character-male-e": member("Raj · Analyst", {
    skin: SKIN.amber, hair: "#2b1d2c", hairStyle: "short", hat: "turban", hatColour: "#ef8a1f", hatTrim: "#fff3dc", face: "beard", top: "#1c7a86", topStyle: "vest",
    trim: "#fff3dc", legs: "#4a3a5c", shoes: "#6b3a26",
  }),
  "character-male-f": member("Grandpa Theo", {
    skin: SKIN.peach, eyes: "#3f7fc0", hair: "#ece4ea", hairStyle: "wreath", face: ["glasses", "moustache"], frame: "#6b3a26", top: "#2f6b45", topStyle: "cardigan",
    trim: "#f0b83a", legs: "#6b4a3a", shoes: "#4a2f2a",
  }),
};

/** Eighteen people you meet on any working day. */
const EVERYDAY: CastGroup = {
  "character-blocky-a": member("Lena · Copywriter", {
    skin: SKIN.fair, eyes: "#3f7fc0", lashes: true, hair: "#f0c050", hairStyle: "braids", ribbon: "#d8392f", top: "#c0392f", topStyle: "plaid", trim: "#ffd9a0",
    legs: "#3a5a9c", shoes: "#6b3a26",
  }),
  "character-blocky-b": member("Tomas · Videographer", {
    skin: SKIN.honey, hair: "#b8602a", hairStyle: "curly", face: "freckles", top: "#2f7a4a", topStyle: "jacket", trim: "#ffd23f", legs: "#3b3548", shoes: "#d8392f",
  }),
  "character-blocky-c": member("Grace · Morning runner", {
    skin: SKIN.peach, eyes: "#2f7d5a", lashes: true, hair: "#d85a24", hairStyle: "pony", ribbon: "#1c9c96", top: "#1c9c96", topStyle: "sport", trim: "#fff8ec",
    legs: "#33305c", bottom: "shorts", shoes: "#ff5a6b",
  }),
  "character-blocky-d": member("Idris · Sound engineer", {
    skin: SKIN.brown, hair: "#2b1d2c", hairStyle: "locs", hat: "beanie", hatColour: "#c92f45", hatTrim: "#ffd76b", top: "#1c8c86", topStyle: "hoodie", legs: "#5c2f6b",
    shoes: "#fbf4e4",
  }),
  "character-blocky-e": member("Yuki · Translator", {
    skin: SKIN.fair, lashes: true, hair: "#241a2e", hairStyle: "bob", hat: "bow", hatColour: "#e8405c", top: "#a82f5c", topStyle: "dress", trim: "#fff3dc",
    legs: "#a82f5c", shoes: "#33222f",
  }),
  "character-blocky-f": member("Paul · Facility manager", {
    skin: SKIN.peach, hair: "#8a4a24", hairStyle: "bald", face: "beard", top: "#2c6fb0", topStyle: "shirt", legs: "#5a4632", shoes: "#4a2f2a", neck: "lanyard",
    extra: "#e8a020",
  }),
  "character-blocky-g": member("Anong · Event planner", {
    skin: SKIN.tan, lashes: true, hair: "#2b1d2c", hairStyle: "long", hat: "flower", hatColour: "#ff8fb0", top: "#138a8f", topStyle: "dress", trim: "#ffd76b",
    legs: "#138a8f", shoes: "#e8a020",
  }),
  "character-blocky-h": member("Viktor · Notary", {
    skin: SKIN.fair, eyes: "#56707c", hair: "#b8b0c4", hairStyle: "slick", face: "walrus", top: "#6b2f5a", topStyle: "suit", legs: "#4a2f4c", shoes: "#33222f",
    neck: "tie", extra: "#f0b83a",
  }),
  "character-blocky-i": member("Zoe · Social media", {
    skin: SKIN.peach, eyes: "#7a4fc0", lashes: true, hair: "#f0689c", hairStyle: "twin", ribbon: "#ffd23f", top: "#4a5fc0", topStyle: "overalls", trim: "#ffe08a",
    legs: "#4a5fc0", shoes: "#fbf4e4",
  }),
  "character-blocky-j": member("Marcus · Finance", {
    skin: SKIN.brown, hair: "#33222f", hairStyle: "curly", face: "glasses", frame: "#2a1c30", top: "#7ac0f0", topStyle: "shirt", legs: "#2f3f6e", shoes: "#6b3a26",
    neck: "tie", extra: "#d8392f",
  }),
  "character-blocky-k": member("Ines · Journalist", {
    skin: SKIN.honey, eyes: "#2f7d5a", lashes: true, hair: "#5c2c62", hairStyle: "wavy", top: "#e8a020", topStyle: "coat", trim: "#6b3a26", legs: "#33447c",
    shoes: "#4a2f2a", neck: "scarf", extra: "#2a8c86",
  }),
  "character-blocky-l": member("Pete · Warehouse", {
    skin: SKIN.peach, hair: "#6b3a22", hairStyle: "short", hat: "cap", hatColour: "#ef7a24", hatTrim: "#fff3dc", face: "stubble", top: "#2f5fa8", topStyle: "plain",
    legs: "#3a5a9c", shoes: "#6b3a26",
  }),
  "character-blocky-m": member("Ruth · Archivist", {
    skin: SKIN.brown, hair: "#d8d0dc", hairStyle: "curly", face: "glasses", frame: "#3a2468", top: "#c02f4c", topStyle: "sweater", trim: "#ffe9b0", legs: "#3a2f5c",
    bottom: "skirt", shoes: "#4a2f2a", neck: "necklace", extra: "#3fb0c0",
  }),
  "character-blocky-n": member("Kai · Yoga teacher", {
    skin: SKIN.amber, hair: "#33222f", hairStyle: "topknot", ribbon: "#ef7a24", face: "beard", top: "#7a4fc0", topStyle: "sport", trim: "#ffd76b", legs: "#33305c",
    shoes: "#d99b6c",
  }),
  "character-blocky-o": member("Nadia · Lawyer", {
    skin: SKIN.honey, lashes: true, hair: "#33222f", hairStyle: "short", hat: "hijab", hatColour: "#d8577a", hatTrim: "#fff0dc", top: "#2c3a72", topStyle: "suit",
    legs: "#2c3a72", shoes: "#33222f", neck: "necklace", extra: "#ffd76b",
  }),
  "character-blocky-p": member("Angus · Tour guide", {
    skin: SKIN.fair, eyes: "#2f7d5a", hair: "#e0682a", hairStyle: "quiff", face: ["freckles", "goatee"], top: "#23665c", topStyle: "vest", trim: "#fff3dc",
    legs: "#6b4a3a", shoes: "#4a2f2a",
  }),
  "character-blocky-q": member("Dao · Game artist", {
    skin: SKIN.tan, lashes: true, hair: "#2f8fd8", hairStyle: "pixie", face: "round-glasses", frame: "#33222f", top: "#33284a", topStyle: "jacket", trim: "#ff6f91",
    legs: "#5a3a78", shoes: "#ff6f91",
  }),
  "character-blocky-r": member("Hassan · Night shift", {
    skin: SKIN.amber, hair: "#2b1d2c", hairStyle: "short", hat: "beanie", hatColour: "#e8a020", hatTrim: "#fff3dc", face: "beard", top: "#2c4a8c", topStyle: "coat",
    trim: "#fff3dc", legs: "#3b3548", shoes: "#6b3a26",
  }),
};

/** People with a trade or a passion, and one friendly zombie. */
const REGULARS: CastGroup = {
  "character-zombie-matt": member("Matt · Friendly zombie", {
    skin: "#8fbf5a", eyes: "#ffd23f", hair: "#4a3a34", hairStyle: "messy", face: "stubble", top: "#c8482f", topStyle: "stripes", trim: "#f0dcb0", legs: "#4a4a7c",
    bottom: "shorts", shoes: "#4a2f2a",
  }),
  "character-pm-jimmy": member("Jimmy · Courier", {
    skin: SKIN.brown, hair: "#2b1d2c", hairStyle: "short", hat: "cap", hatColour: "#f0b01f", hatTrim: "#6b3a1e", top: "#f0b01f", topStyle: "uniform", trim: "#6b3a1e",
    legs: "#6b3a1e", bottom: "shorts", shoes: "#33222f", back: "satchel", extra: "#a8482a",
  }),
  "character-pm-old-moustache": member("Old Moustache · Carpenter", {
    skin: SKIN.honey, hair: "#f4ece8", hairStyle: "short", hat: "newsboy", hatColour: "#7a4f9c", hatTrim: "#fff3dc", face: "walrus", top: "#6b4226", topStyle: "overalls",
    trim: "#d8492f", legs: "#6b4226", shoes: "#33222f",
  }),
  "character-pm-cappy": member("Cappy · Skater", {
    skin: SKIN.peach, hair: "#c86a2a", hairStyle: "messy", hat: "cap", hatColour: "#2f8fd8", hatTrim: "#fff3dc", face: "freckles", top: "#d8392f", topStyle: "hoodie",
    legs: "#4a3f5c", bottom: "shorts", shoes: "#ffd23f",
  }),
  "character-pm-observer": member("The Observer · Birdwatcher", {
    skin: SKIN.tan, hair: "#8a7f98", hairStyle: "short", hat: "explorer", hatColour: "#e0c080", hatTrim: "#6b4226", face: ["round-glasses", "goatee"], frame: "#33222f",
    top: "#6f7f2c", topStyle: "jacket", trim: "#fff3dc", legs: "#6b4a3a", shoes: "#4a2f2a", back: "backpack", extra: "#c0562a",
  }),
  "character-pm-hugo": member("Chef Hugo", {
    skin: SKIN.amber, hair: "#2b1d2c", hairStyle: "short", hat: "chef", face: "moustache", top: "#fff8ec", topStyle: "uniform", trim: "#e0b04a", legs: "#3b3548",
    shoes: "#33222f", neck: "scarf", extra: "#d8392f",
  }),
  "character-pm-chill": member("Chill · Surfer", {
    skin: SKIN.amber, eyes: "#3f7fc0", hair: "#f7d870", hairStyle: "long", face: "shades", top: "#17a0a8", topStyle: "jacket", trim: "#ffe0b0", legs: "#ef6a3a",
    bottom: "shorts", shoes: "#d99b6c", neck: "necklace", extra: "#fff3dc",
  }),
  "character-pm-retroman": member("Retroman · Disco king", {
    skin: SKIN.amber, hair: "#5a2f1e", hairStyle: "afro", face: ["shades", "moustache"], frame: "#e8a020", top: "#ef6a1f", topStyle: "suit", legs: "#ef6a1f",
    shoes: "#fff3dc", neck: "necklace", extra: "#ffd23f",
  }),
  "character-pm-kate": member("Kate · Site engineer", {
    skin: SKIN.fair, lashes: true, hair: "#a83a24", hairStyle: "braids", ribbon: "#ffd23f", hat: "hard-hat", hatColour: "#ef6a1f", hatTrim: "#fff3dc", top: "#2f66b8",
    topStyle: "hi-vis", trim: "#ffd93f", legs: "#6b4a3a", shoes: "#c8862a",
  }),
  "character-pm-mafiossini": member("Mafiossini · Crooner", {
    skin: SKIN.honey, hair: "#241a2a", hairStyle: "slick", hat: "fedora", hatColour: "#3a2f4c", hatTrim: "#c92f45", face: "moustache", top: "#3a2f4c", topStyle: "suit",
    legs: "#3a2f4c", shoes: "#fff3dc", neck: "tie", extra: "#c92f45",
  }),
  "character-pm-david": member("David · Teacher", {
    skin: SKIN.honey, hair: "#4a2c20", hairStyle: "parted", face: "glasses", frame: "#33222f", top: "#d89a1c", topStyle: "vest", trim: "#8fc8f0", legs: "#5a3a4c",
    shoes: "#6b3a26",
  }),
  "character-pm-samuela": member("Samuela · Dancer", {
    skin: SKIN.brown, lashes: true, hair: "#33202a", hairStyle: "ringlets", hat: "flower", hatColour: "#ffd23f", top: "#d8283f", topStyle: "dress", trim: "#ffb03a",
    legs: "#d8283f", shoes: "#ffb03a", neck: "necklace", extra: "#ffd23f",
  }),
  "character-pm-jennifer": member("Dr. Jennifer", {
    skin: SKIN.peach, eyes: "#3f7fc0", lashes: true, hair: "#e6ad45", hairStyle: "pony", ribbon: "#1c8c86", top: "#fffaf0", topStyle: "coat", trim: "#58b8c8",
    legs: "#1c8c86", shoes: "#fffaf0", neck: "lanyard", extra: "#1c8c86",
  }),
  "character-pm-erika": member("Erika · Punk drummer", {
    skin: SKIN.fair, eyes: "#2f7d5a", lashes: true, hair: "#d8287a", hairStyle: "mohawk", top: "#33284a", topStyle: "jacket", trim: "#b0e03a", legs: "#c92f45",
    shoes: "#33222f",
  }),
  "character-pm-lydia": member("Lydia · Librarian", {
    skin: SKIN.peach, lashes: true, hair: "#a8482a", hairStyle: "side-braid", ribbon: "#ffd76b", face: "round-glasses", frame: "#2f6b45", top: "#2f6b45",
    topStyle: "cardigan", trim: "#ffe9b0", legs: "#8a4a24", bottom: "skirt", shoes: "#4a2f2a",
  }),
  "character-pm-olivia": member("Olivia · Always cold", {
    skin: SKIN.honey, eyes: "#2f7d5a", lashes: true, hair: "#8a4a24", hairStyle: "long", hat: "ear-muffs", hatColour: "#ff5f8f", hatTrim: "#c02f6b", top: "#2f86c8",
    topStyle: "coat", trim: "#fff3dc", legs: "#33447c", shoes: "#8a4a24", neck: "scarf", extra: "#ff5f8f",
  }),
  "character-pm-rose": member("Rose · Tea lady", {
    skin: SKIN.fair, hair: "#cfc6e4", hairStyle: "bob", hat: "sunhat", hatColour: "#c02f6b", hatTrim: "#ffd76b", top: "#4a7fc0", topStyle: "shawl", trim: "#fff3dc",
    legs: "#4a7fc0", shoes: "#6b2f4c",
  }),
  "character-pm-shiro": member("Shiro · Illustrator", {
    skin: SKIN.peach, eyes: "#7a4fc0", hair: "#f4f0f8", hairStyle: "spiky", top: "#3a2f5c", topStyle: "sweater", trim: "#6a5a9c", legs: "#4a3f5c", shoes: "#d8392f",
    neck: "scarf", extra: "#d8392f",
  }),
  "character-pm-kyle": member("Kyle · Intern", {
    skin: SKIN.peach, eyes: "#3f7fc0", hair: "#b8702a", hairStyle: "side", top: "#3f9c4a", topStyle: "stripes", trim: "#fff3dc", legs: "#3a5a9c", shoes: "#d8392f",
    back: "backpack", extra: "#ef7a24",
  }),
  "character-pm-robert": member("Robert · Director", {
    skin: SKIN.brown, hair: "#ddd4e0", hairStyle: "short", face: "beard", top: "#1a5f6b", topStyle: "suit", legs: "#1a5f6b", shoes: "#33222f", neck: "tie",
    extra: "#ef7a24",
  }),
  "character-pm-lilbro": member("Lil Bro · Trainee", {
    skin: SKIN.deep, hair: "#241a2a", hairStyle: "quiff", top: "#f2bd2a", topStyle: "sport", trim: "#2f55b0", legs: "#2f55b0", bottom: "shorts", shoes: "#fff3dc",
  }),
  "character-pm-mikel": member("Mikel · Bike messenger", {
    skin: SKIN.tan, hair: "#33222f", hairStyle: "messy", hat: "band", hatColour: "#ffd23f", face: "stubble", top: "#2f8fd8", topStyle: "sport", trim: "#ffd23f",
    legs: "#33284a", bottom: "shorts", shoes: "#ffd23f", back: "backpack", extra: "#d8392f",
  }),
  "character-pm-baldman": member("Baldman · Strongman", {
    skin: SKIN.honey, hair: "#4a2418", hairStyle: "bald", face: "walrus", top: "#c92f45", topStyle: "stripes", trim: "#fff3dc", legs: "#33305c", shoes: "#4a2f2a",
  }),
};

/** Costume people: the club that plays on Friday evenings. */
const ADVENTURERS: CastGroup = {
  "character-kaykit-barbarian": member("Barbarian", {
    skin: SKIN.peach, eyes: "#3f7fc0", hair: "#c8501f", hairStyle: "wild", hat: "horns", hatColour: "#8a8498", hatTrim: "#d89a3a", face: "long-beard", top: "#7a4524",
    topStyle: "tunic", trim: "#e0b04a", legs: "#5a3a2c", shoes: "#4a2f2a", back: "cape", extra: "#8c2f2a",
  }),
  "character-kaykit-knight": member("Knight", {
    skin: SKIN.honey, hair: "#5a3322", hairStyle: "short", hat: "helmet", hatColour: "#a8b4cc", hatTrim: "#d8283f", top: "#a8b4cc", topStyle: "armour", trim: "#e8a020",
    legs: "#4a5678", shoes: "#6a7694", back: "cape", extra: "#c92f45",
  }),
  "character-kaykit-mage": member("Mage", {
    skin: SKIN.honey, eyes: "#7a4fc0", hair: "#f4ece8", hairStyle: "long", hat: "wizard", hatColour: "#5a35a0", hatTrim: "#ffd23f", face: "long-beard", top: "#5a35a0",
    topStyle: "star-robe", trim: "#ffd23f", legs: "#3a2468", shoes: "#4a2f2a",
  }),
  "character-kaykit-ranger": member("Ranger", {
    skin: SKIN.tan, eyes: "#2f7d5a", lashes: true, hair: "#d8702a", hairStyle: "side-braid", ribbon: "#ffd23f", hat: "alpine", hatColour: "#2f7a3a", hatTrim: "#c92f45",
    top: "#2f7a3a", topStyle: "tunic", trim: "#7a4524", legs: "#7a4f30", shoes: "#4a2f2a", back: "leaf-cloak", extra: "#4f8f2c",
  }),
  "character-kaykit-rogue": member("Rogue", {
    skin: SKIN.amber, hair: "#2b1d2c", hairStyle: "messy", hat: "bandana", hatColour: "#c92f45", face: ["eyepatch", "stubble"], top: "#4a3a5c", topStyle: "jacket",
    trim: "#fff3dc", legs: "#6b4a3a", shoes: "#33222f",
  }),
  "character-kaykit-rogue-hooded": member("Hooded rogue", {
    skin: SKIN.honey, eyes: "#2f9c6a", hair: "#4a2c20", hairStyle: "side", hat: "hood", hatColour: "#4b3a86", hatTrim: "#c8862a", face: "mask", top: "#3a2f5c",
    topStyle: "tunic", trim: "#c8862a", legs: "#4a3a4c", shoes: "#33222f", back: "cape", extra: "#5a3f8c",
  }),
};

export const OFFICE_PEOPLE: CastGroup = { ...TEAM, ...EVERYDAY, ...REGULARS, ...ADVENTURERS };
