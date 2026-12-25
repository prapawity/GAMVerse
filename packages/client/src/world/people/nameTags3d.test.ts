import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { NameTags3d, projectTag, type TaggedPerson } from "./nameTags3d";

const CHAR_PX = 10, TAG_HEIGHT_PX = 28;
class FakeElement {
  children: FakeElement[] = []; className = ""; textContent = ""; hidden = false; writes = 0; parent: FakeElement | null = null;
  classes = new Set<string>();
  classList = { toggle: (name: string, on: boolean) => { if (on) this.classes.add(name); else this.classes.delete(name); } };
  style: Record<string, unknown> = new Proxy({ setProperty() {} } as Record<string, unknown>, { set: (target, key, value) => { this.writes += 1; target[String(key)] = value; return true; } });
  get offsetWidth(): number { return this.children.reduce((sum, child) => sum + (child.hidden ? 0 : child.textContent.length * CHAR_PX), 0); }
  get offsetHeight(): number { return TAG_HEIGHT_PX; }
  setAttribute() {}
  append(...nodes: FakeElement[]) { nodes.forEach((node) => this.appendChild(node)); }
  appendChild(node: FakeElement) { node.parent = this; this.children.push(node); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this); }
}
function camera(): PerspectiveCamera {
  const view = new PerspectiveCamera(50, 800 / 600, 0.1, 100);
  view.position.set(0, 0, 10);
  view.lookAt(0, 0, 0);
  view.updateMatrixWorld(true);
  return view;
}
const person = (text: string, x = 0, extra: Partial<TaggedPerson> = {}): TaggedPerson => ({ text, local: false, x, y: 0, z: 0, ...extra });
function withPage(run: (tags: NameTags3d, signs: () => FakeElement[], host: FakeElement) => void): void {
  const before = globalThis.document, host = new FakeElement();
  Object.assign(globalThis, { document: { createElement: () => new FakeElement() } });
  try { run(new NameTags3d(host as unknown as HTMLElement), () => host.children[0].children, host); } finally { Object.assign(globalThis, { document: before }); }
}
const shown = (signs: FakeElement[]) => signs.filter((sign) => sign.style.display !== "none").map((sign) => sign.children[1].textContent);

test("a name stands where its person is, and nowhere when the person is behind the camera or outside", () => {
  assert.deepEqual(projectTag(new Vector3(0, 0, 0), camera(), 800, 600), { left: 400, top: 300 });
  assert.equal(projectTag(new Vector3(0, 0, 20), camera(), 800, 600), null);
  assert.equal(projectTag(new Vector3(40, 0, 0), camera(), 800, 600), null);
});
test("people who stand together do not cover each other's names", () => withPage((tags, signs) => {
  tags.frame(camera(), 800, 600, [["a", person("Ann")], ["b", person("Ben")], ["me", person("You", 0, { local: true })]]);
  assert.deepEqual(shown(signs()).sort(), ["Ann", "Ben", "You"]);
  const tops = signs().map((sign) => Number(/, (-?[\d.]+)px\)/.exec(String(sign.style.transform))![1])).sort((x, y) => x - y);
  for (let i = 1; i < tops.length; i += 1) assert.ok(tops[i] - tops[i - 1] >= TAG_HEIGHT_PX, String(tops));
  assert.equal(Math.max(...tops), 300 - TAG_HEIGHT_PX, "the own name is the nearest to its person");
  assert.ok(signs().find((sign) => sign.children[1].textContent === "You")!.classes.has("is-own"));
}));
test("in a crowd everybody without room for a name keeps the badge over the head, and gets the name back later", () => withPage((tags, signs) => {
  const crowd = (busy: boolean) => Array.from({ length: 12 }, (_, i) => [`p${i}`, person(`Person ${i}`, (i % 4) * 0.2, busy ? { status: "do-not-disturb" } : {})] as const), visible = () => signs().filter((sign) => sign.style.display !== "none");
  tags.frame(camera(), 800, 600, crowd(true));
  const nameless = visible().filter((sign) => sign.children[1].hidden);
  assert.equal(visible().length, 12, "nobody is without a sign");
  assert.ok(nameless.length > 2 && nameless.length < 12, "some have only a badge");
  for (const sign of nameless) assert.ok(!sign.children[0].hidden && sign.children[0].textContent === "–" && /, 300px\) translate\(-50%, -100%\)$/.test(String(sign.style.transform)), String(sign.style.transform));
  const writes = signs().map((sign) => sign.writes);
  tags.frame(camera(), 800, 600, crowd(true));
  assert.deepEqual(signs().map((sign) => sign.writes), writes, "a still crowd writes nothing");
  tags.frame(camera(), 800, 600, crowd(false));
  assert.equal(visible().length, 12 - nameless.length, "without a badge there is nothing to show");
  const last = signs().indexOf(nameless[0]);
  tags.frame(camera(), 800, 600, [crowd(false)[last]!]);
  assert.deepEqual([shown(signs()), signs()[0].children[1].hidden], [[`Person ${last}`], false]);
}));
test("names follow changes, hide on the 2D map and leave with their person", () => withPage((tags, signs, host) => {
  tags.frame(camera(), 800, 600, [["a", person("Ann")], ["b", null]]);
  assert.equal(signs().length, 1, "no sign for somebody who must not be seen");
  tags.frame(camera(), 800, 600, [["a", person("Ann", 0, { status: "lunch" })]]);
  assert.deepEqual([signs()[0].children[0].textContent, signs()[0].children[0].hidden], ["♨", false]);
  tags.hide();
  assert.deepEqual(shown(signs()), []);
  tags.frame(camera(), 800, 600, [["a", person("Ann")]]);
  assert.deepEqual(shown(signs()), ["Ann"]);
  tags.frame(camera(), 800, 600, []);
  assert.equal(signs().length, 0);
  tags.dispose();
  assert.equal(host.children.length, 0);
}));
test("a still picture writes nothing to the page", () => withPage((tags, signs) => {
  const still = () => tags.frame(camera(), 800, 600, [["a", person("Ann")], ["b", person("Ben", 2)]]);
  still();
  const writes = signs().map((sign) => sign.writes);
  still();
  assert.deepEqual(signs().map((sign) => sign.writes), writes);
}));

test("a press on a name finds its person, but never a name that is hidden", () => withPage((tags) => {
  tags.frame(camera(), 800, 600, [["a", person("Ann")], ["b", person("Ben", 40)]]);
  assert.equal(tags.at(400, 300 - TAG_HEIGHT_PX / 2), "a");
  assert.equal(tags.at(400, 300 + TAG_HEIGHT_PX), null);
  tags.hide();
  assert.equal(tags.at(400, 300 - TAG_HEIGHT_PX / 2), null);
}));

test("names are written larger at eye level", () => withPage((tags, _signs, host) => {
  const written: string[] = [];
  host.children[0]!.style.setProperty = (name: string, value: string) => { if (name === "--tag-font") written.push(value); };
  tags.enlarge(true);
  tags.enlarge(true);
  tags.enlarge(false);
  assert.deepEqual(written, ["20px", "16px"], "and only when the view changes");
}));
