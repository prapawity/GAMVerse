import assert from "node:assert/strict";
import test from "node:test";
import { journeyMatter } from "../office/matters";
import { showChairTool } from "./chairTravel";

test("manual chair tools disappear for searching, walking and following, but return after the journey", () => {
  for (const kind of ["walking", "walkingTo", "following"] as const) {
    assert.equal(showChairTool([{ kind }]), false, kind);
  }
  assert.equal(showChairTool([]), true);
  assert.equal(showChairTool([{ kind: "news" }, { kind: "seat" }]), true);
});

test("route searching hides manual chair controls before a started acknowledgement", () => {
  for (const news of [null, { kind: "searching" }] as const) {
    const matter = journeyMatter({ active: true, news, problem: false });
    assert.ok(matter);
    assert.equal(showChairTool([matter]), false);
  }
});
