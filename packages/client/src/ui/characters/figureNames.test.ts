import assert from "node:assert/strict";
import test from "node:test";
import { characterLabel } from "../../assets/characterNames";
import { characterGroups } from "./characterGroups";
import { figureNameParts, thaiFigureName } from "./figureNames";

const ENGLISH = /[A-Za-z]/, OWN_NAMES = ["Captain Odell", "Chef Hugo", "Dr. Jennifer", "Grandma Elin", "Grandpa Theo"];

test("every group and the work of every figure to choose is said in Thai", () => {
  const left: string[] = [];
  for (const group of characterGroups(null)) {
    if (ENGLISH.test(thaiFigureName(group.label))) left.push(group.label);
    group.ids.forEach((id, index) => {
      const name = characterLabel(id, index), thai = thaiFigureName(name);
      if (OWN_NAMES.includes(name)) return;
      if (ENGLISH.test(name.includes(" · ") ? thai.split(" · ")[1]! : thai)) left.push(name);
    });
  }
  assert.deepEqual(left, []);
});

test("the own name of a figure stays, and an unknown name stays whole", () => {
  assert.equal(thaiFigureName("Bram · Lighthouse keeper"), "Bram · คนเฝ้าประภาคาร");
  assert.equal(thaiFigureName("Ava"), "Ava");
  assert.equal(thaiFigureName("Nobody · Unheard of"), "Nobody · Unheard of");
});

test("the tile can omit the occupation without cutting a multi-word name", () => {
  assert.deepEqual(figureNameParts("Captain Odell"), { name: "Captain Odell", occupation: "" });
  assert.deepEqual(figureNameParts("Bram · คนเฝ้าประภาคาร"), { name: "Bram", occupation: "คนเฝ้าประภาคาร" });
});
