import assert from "node:assert/strict";
import test from "node:test";
import { browserPlace } from "./browserSettings";
import { pageMarks, putPageMarks } from "./pageMarks";
import { checkedSettings, DEFAULT_SETTINGS, languageOfBrowser, PersonSettingsStore, readSettings, shownSettings, type Computer, type PersonSettings } from "./personSettings";

const COMPUTER: Computer = { languages: ["th-TH", "en"], dark: false, lessMotion: false };

test("a wrong value costs only itself", () => {
  assert.deepEqual(checkedSettings({ letters: 150, language: "de", light: "purple", calm: "yes", more: 1 }), { ...DEFAULT_SETTINGS, letters: 150 });
  assert.deepEqual(checkedSettings({ letters: "150", language: "th", light: "evening", calm: false }), { letters: 100, language: "th", light: "evening", calm: false });
  for (const broken of ["", "{", "null", "[]", "7"]) assert.deepEqual(readSettings(broken, null), DEFAULT_SETTINGS, broken);
});

test("the colour theme of the older app is taken over once, unless nobody chose it", () => {
  assert.equal(readSettings(null, "dark").light, "evening");
  assert.equal(readSettings(null, "light").light, "day");
  assert.equal(readSettings(null, "app").light, "computer");
  assert.equal(readSettings('{"light":"day"}', "dark").light, "day");
});

test("the language is the person's choice, else the first one of the browser that we speak", () => {
  assert.equal(languageOfBrowser(["de-DE", "TH-th", "en"]), "th");
  assert.equal(languageOfBrowser(["en-GB", "th"]), "en");
  assert.equal(languageOfBrowser(["de", "fr"]), "en");
  assert.equal(languageOfBrowser([]), "en");
  assert.equal(shownSettings({ ...DEFAULT_SETTINGS, language: "en" }, COMPUTER).language, "en");
  assert.equal(shownSettings(DEFAULT_SETTINGS, COMPUTER).language, "th");
});

test("evening and calm follow the computer until the person chooses", () => {
  const late: Computer = { ...COMPUTER, dark: true, lessMotion: true };
  assert.deepEqual(shownSettings(DEFAULT_SETTINGS, late), { letters: 100, language: "th", light: "evening", calm: true });
  assert.deepEqual(shownSettings({ ...DEFAULT_SETTINGS, light: "day", calm: false }, late), { letters: 100, language: "th", light: "day", calm: false });
});

test("a change is kept, told at once, and told only when something is different", () => {
  const written: PersonSettings[] = [];
  let kept: PersonSettings = DEFAULT_SETTINGS, computer = COMPUTER, told = 0;
  const store = new PersonSettingsStore({ read: () => kept, write: (settings) => { kept = settings; written.push(settings); }, computer: () => computer });
  const stop = store.subscribe(() => { told += 1; });
  store.change({ letters: 125 });
  assert.equal(store.shown().letters, 125);
  assert.equal(written.at(-1)?.letters, 125);
  store.change({ letters: 125 });
  store.look();
  assert.equal(told, 1);
  computer = { ...COMPUTER, dark: true };
  store.look();
  assert.equal(store.shown().light, "evening");
  kept = { ...kept, language: "en" };
  store.look();
  assert.equal(store.shown().language, "en");
  assert.equal(told, 3);
  stop();
  store.change({ calm: true });
  assert.equal(told, 3);
});

test("a browser that keeps nothing still uses the choice until the tab is closed", () => {
  const refuse = () => { throw new Error("storage is switched off"); };
  const store = new PersonSettingsStore(browserPlace(() => ({ getItem: refuse, setItem: refuse }), () => COMPUTER));
  store.change({ letters: 150 });
  store.look();
  assert.equal(store.settings().letters, 150);
});

test("the page carries language, letters, light and calm", () => {
  const page = { lang: "en", dataset: { other: "kept" } as Record<string, string | undefined> };
  putPageMarks(page, pageMarks({ letters: 150, language: "th", light: "evening", calm: true }));
  assert.deepEqual(page, { lang: "th", dataset: { other: "kept", text: "150", theme: "evening", calm: "on", appTheme: "dark" } });
});
