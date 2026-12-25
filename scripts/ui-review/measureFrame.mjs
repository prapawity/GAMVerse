/**
 * Measures every state of the office frame: node scripts/ui-review/measureFrame.mjs 1280x720 [states] [100,125,150] [th,en] [day,evening]
 * What it needs: browser.mjs. It ends with 1 when something is wrong.
 */
import { readFileSync } from "node:fs";
import { openFrame } from "./browser.mjs";

/** What a small laptop with the largest letters must still show on one page. */
const LEAST_ON_A_PAGE = { size: "1280x720", text: 150, "people-here": [".k-page-entry .k-row", 3], book: [".f-room", 2], settings: [".k-page .k-choice-name", 2] };
/** Names of these states are longer than any line: they may end with three dots, but nothing may move or leave its box. */
const LONG_NAMES = /-(names|long)$/;
const LONGEST_NAME = "Wolfeschlegelsteinhausenbergerdorffstadt";
/** The names on the still map of this page; the real map keeps them apart itself (world/people). */
const ON_THE_MAP = /k-tag/;
/** A name of 40 letters fills three lines of a row; its last buttons are reached by scrolling the page. */
const HIGH_ROW = "people-long";
const SPEAKERS = { th: ["ธนา", "จิราพร มั่นคง", "กัญญารัตน์ ศรีสุวรรณรัตน์", "W".repeat(40)], en: ["Thana", "Jiraporn Mankong", "Christopher Montgomery", "W".repeat(40)] };

const [size = "1440x900", only = "all", texts = "100,125,150", languages = "th,en", lights = "day,evening"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number), measure = readFileSync(new URL("./measureScreen.mjs", import.meta.url), "utf8").replaceAll("export ", "");

/** Runs in the page: what measureScreen.mjs cannot know, because it belongs to this frame. */
function frameProblems() {
  const found = [], phone = innerWidth <= 800, seen = (element) => element.checkVisibility() && element.getBoundingClientRect().width > 0;
  const bar = document.querySelector(".k-bar"), parts = [...bar.children].map((part) => part.getBoundingClientRect());
  if (!phone && (parts.some((a) => parts.some((b) => b.top >= a.bottom)) || parts.some((a) => a.right > innerWidth))) found.push("the bar is more than one line");
  const cards = [...document.querySelectorAll("[data-covers-map], .f-low > *")].filter(seen).map((element) => [element, element.getBoundingClientRect()]);
  cards.forEach(([element, a], at) => {
    if (a.left < -1 || a.top < -1 || a.right > innerWidth + 1 || a.bottom > innerHeight + 1) found.push(`${element.className} leaves the window`);
    for (const [other, b] of cards.slice(at + 1)) if (!element.contains(other) && !other.contains(element) && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) found.push(`${element.className} meets ${other.className}`);
  });
  for (const element of document.querySelectorAll("button, .f-ask, .k-card, .k-panel, .k-panel-body, .f-now, .f-who")) if (seen(element) && element.scrollWidth > element.clientWidth + 1) found.push(`words leave ${element.className}: ${element.textContent.slice(0, 40)}`);
  for (const page of document.querySelectorAll(".k-page")) if (seen(page) && ![...page.querySelectorAll(".k-page-entry:not([hidden]) *")].some((element) => { const box = element.getBoundingClientRect(); return box.width > 20 && box.height > 15; })) found.push("an empty page");
  // The person or booking that the panel speaks about stands on the page.
  const { open, chosen } = window.frameStore.get();
  if (open === "people" && chosen && document.querySelector(".k-page")) {
    const row = document.querySelector(".k-opened-row"), page = row?.closest(".k-page").getBoundingClientRect(), head = row?.querySelector(".k-row").getBoundingClientRect();
    if (!row || !seen(row) || head.top < page.top - 1 || head.bottom > page.bottom + 1) found.push("the chosen row is not visible");
  }
  // Whole words on one line. Thai is written without spaces, so the browser says where its words end; a word joiner holds two of them together.
  const thai = new Intl.Segmenter("th", { granularity: "word" }), walk = document.createTreeWalker(document.querySelector(".f-frame"), NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (!seen(node.parentElement) || node.parentElement.closest(".k-heard-only")) continue;
    const words = [...node.data.matchAll(/[A-Za-z]+/g)].map((word) => [word.index, word[0]]);
    let held = null;
    for (const { index, segment } of thai.segment(node.data)) {
      if (!/[\u0e00-\u0e7f\u2060]/.test(segment)) { held = null; continue; }
      if (held && (segment.startsWith("\u2060") || held[1].endsWith("\u2060"))) held[1] += segment;
      else words.push(held = [index, segment]);
    }
    for (const [index, word] of words) {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      if (new Set([...range.getClientRects()].filter((box) => box.width > 1).map((box) => Math.round(box.top))).size > 1) found.push(`broken word: ${word.replaceAll("\u2060", "")}`);
    }
  }
  // My own figure and the chosen colleague are never covered. On a phone a panel or a question may lie on the map.
  const stage = document.querySelector(".f-stage").getBoundingClientRect();
  if (!document.querySelector(".f-map").inert && !(phone && document.querySelector(".has-panel, .f-ask"))) for (const tag of document.querySelectorAll("[data-figure=me], [data-figure]:has(.is-pick)")) {
    const box = tag.getBoundingClientRect(), x = (box.left + box.right) / 2;
    if ([box.top + 5, box.bottom + 40].some((y) => x < stage.left || x > stage.right || y > stage.bottom || y < stage.top || !document.elementFromPoint(x, y)?.closest(".l-map"))) found.push(`${tag.dataset.figure} is covered`);
  }
  // Mic and camera are always there, and so is the way out of a talk.
  for (const [name, wanted] of [["mic", "[data-state]"], ["leave", window.frameStore.get().talk ? ".k-bar-btn.is-danger" : null]]) if (wanted && ![...document.querySelectorAll(`.k-bar ${wanted}`)].some(seen)) found.push(`no button in the bar: ${name}`);
  return found;
}

/** Where the bar and its buttons stand, and how large they are, while people with other names speak or the next appointment has another title. */
const barWithNames = (names) => (async () => {
  const places = [];
  for (const name of names) {
    const { talk, appointments } = window.frameStore.get();
    window.frameStore.change(talk ? { talk: { ...talk, people: talk.people.map((person) => person.talking ? { ...person, name } : person) } } : { appointments: { ...appointments, items: appointments.items.map((entry) => ({ ...entry, title: name })) } });
    await new Promise((done) => setTimeout(done, 80));
    places.push([".k-bar", "[data-state]", ".k-bar-btn.is-danger, .k-bar-btn.is-side"].map((part) => { const { left, top, width } = document.querySelector(part)?.getBoundingClientRect() ?? {}; return [left, top, width].map(Math.round).join(); }).join(" "));
  }
  return places;
})();

const { browser, page, states, look } = await openFrame({ width, height }), found = new Map();
let screens = 0;
const note = (problem, where) => found.set(problem, [...found.get(problem) ?? [], where]);
page.on("pageerror", (error) => note(`page error: ${error.message.slice(0, 200)}`, "?"));
try {
  await page.evaluate(`window.measure = () => { ${measure}; return measureScreen(); }; window.frameProblems = ${frameProblems}; window.barWithNames = ${barWithNames};`);
  for (const lang of languages.split(",")) for (const text of texts.split(",").map(Number)) {
    for (const light of lights.split(",")) for (const state of only === "all" ? states : only.split(",")) {
      await look({ state, lang, text, light });
      const where = `${state}/${lang}/${text}/${light}`, { general, own } = await page.evaluate(() => ({ general: window.measure(), own: window.frameProblems() }));
      screens += 1;
      for (const problem of own) if (!(LONG_NAMES.test(state) && problem === `broken word: ${LONGEST_NAME}`)) note(problem, where);
      if (general.pageScrollsSideways) note("the page scrolls sideways", where);
      for (const list of Object.keys(general.counts)) for (const entry of general[list]) if (!(list === "cutText" && LONG_NAMES.test(state) && /k-cut|f-now-alone/.test(entry.at)) && !(list === "overlappingText" && ON_THE_MAP.test(entry.at)) && !(list === "tooClose" && state === HIGH_ROW)) note(`${list} ${JSON.stringify(entry)}`, where);
      const least = size === LEAST_ON_A_PAGE.size && text === LEAST_ON_A_PAGE.text && LEAST_ON_A_PAGE[state];
      if (least) {
        const count = await page.locator(least[0]).filter({ visible: true }).count();
        if (count < least[1]) note(`only ${count} of ${least[0]} on a page, ${least[1]} are wanted`, where);
      }
    }
    for (const state of ["talk", "meeting", "desk"]) {
      await look({ state, lang, text });
      const places = await page.evaluate((names) => window.barWithNames(names), SPEAKERS[lang]);
      if (new Set(places).size > 1) note(`the bar moves with a name: ${places.join(" | ")}`, `${state}/${lang}/${text}`);
    }
  }
} finally { await browser.close(); }
console.log(`${size}: ${screens} screens, ${found.size} different problems`);
for (const [problem, places] of found) console.log(`${problem}\n    ${places.length}x ${places.slice(0, 4).join(" ")}`);
process.exitCode = found.size > 0 ? 1 : 0;
