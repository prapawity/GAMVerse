import assert from "node:assert/strict";
import test, { after } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ROOM_PROP_CATALOG, isTemplatePropAsset } from "@gammyverse/shared";

Object.assign(globalThis, { React });
after(() => { Reflect.deleteProperty(globalThis, "React"); });
const { personSettings } = await import("../../settings/browserSettings");
const { OutsideThings } = await import("./OutsideThings");
const { thingName } = await import("../office/thingNames");
const noop = () => {};

test("a chosen catalogue object has its complete name outside its clipped card in both languages", () => {
  const item = ROOM_PROP_CATALOG.find(item => isTemplatePropAsset(item.asset) && item.editorRole === "map-component" && !item.vehicleId)!;
  assert.ok(item);
  for (const language of ["en", "th"] as const) {
    personSettings.change({ language });
    const markup = renderToStaticMarkup(React.createElement(OutsideThings, { props: [], inHand: item.asset, pickedId: null, onTake: noop, onPick: noop, onDelete: noop, onClose: noop }));
    const footer = markup.match(/<footer[^>]*>([\s\S]*?)<\/footer>/)?.[1] ?? "";
    assert.ok(footer.includes(thingName(item, language)), "touch users can read the full selected name");
    assert.match(markup, /editor-outside has-selection/);
    assert.ok(markup.includes(language === "th" ? "กลับไปเลือกสิ่งของ" : "Back to objects"));
    assert.match(markup, /aria-pressed="true"/);
    assert.match(markup, /aria-label="(?:Close|ปิด)"/);
  }
});
