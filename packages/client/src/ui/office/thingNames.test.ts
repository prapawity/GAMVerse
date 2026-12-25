import assert from "node:assert/strict";
import test from "node:test";
import { PROP_SETS, ROOM_PROP_CATALOG } from "@gammyverse/shared";
import { hasGeneratedArt } from "../../assets/generatedArt";
import { en } from "./testOffice";
import { speak } from "../frame/said";
import { offeredThings, thingsOf } from "./furnishing";
import { setName, thingName } from "./thingNames";

const THAI = /[฀-๿]/, item = (asset: string) => offeredThings.find((one) => one.asset === asset)!;

test("everything that can be chosen has a Thai name, and no English word is left in it", () => {
  const without = [...ROOM_PROP_CATALOG.filter(hasGeneratedArt).map((one) => [one.label, thingName(one, "th")]), ...PROP_SETS.map(({ label }) => [label, setName(label, "th")])].filter(([, name]) => !THAI.test(name!) || /[a-z]{4,}/.test(name!));
  assert.deepEqual([...new Set(without.map(([label]) => label))], []);
});

test("English names stay as they were", () => {
  for (const one of offeredThings) assert.equal(thingName(one, "en"), one.label);
});

test("a list names the thing, the hand names its colour too", () => {
  assert.equal(thingName(item("gv-desk-coder-oak"), "th", false), "โต๊ะโปรแกรมเมอร์");
  assert.match(thingName(item("gv-desk-coder-oak"), "th"), /^โต๊ะโปรแกรมเมอร์ ./);
});

test("Thai and English words find the same thing", () => {
  const find = (typed: string) => thingsOf({ kind: "all", find: typed, language: "th", speak: (said) => speak(en, said) }).map(({ id }) => id);
  for (const typed of ["โปรแกรมเมอร์", "programmer"]) assert.ok(find(typed).some((id) => id.startsWith("gv-desk-coder")), typed);
});
