import assert from "node:assert/strict";
import { test } from "node:test";
import type { Facing } from "../../figures/figure.js";
import { personSpriteParts } from "../personFigure.js";
import { differingShare, dotsOf } from "../testing/pictures.js";
import { CAST } from "./cast.js";
import { OFFICE_PEOPLE } from "./officePeople.js";

const PEOPLE = Object.values({ ...OFFICE_PEOPLE, ...CAST }).map(({ name, look }) => ({ name, parts: personSpriteParts(look) }));
/** Less than this share of the picture that differs, and people take one for the other. From behind there is no face to help. */
const FRONT = 0.2, BEHIND = 0.12;

function twins(facing: Facing, least: number): string[] {
  const pictures = PEOPLE.map(({ name, parts }) => ({ name, dots: dotsOf(parts, {}, facing) }));
  return pictures.flatMap((a, i) => pictures.slice(i + 1).flatMap((b) => {
    const share = Math.min(differingShare(a.dots, b.dots), differingShare(b.dots, a.dots));
    return share > least ? [] : [`${a.name} and ${b.name}: ${(share * 100).toFixed(0)} %`];
  }));
}

test("no two of all the people in the picker look alike on the map", () => { assert.deepEqual(twins(0, FRONT), []); });
test("from behind people are told from each other too", () => { assert.deepEqual(twins(2, BEHIND), []); });
