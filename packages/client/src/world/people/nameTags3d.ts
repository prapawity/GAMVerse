import { Vector3, type Camera } from "three";
import { layoutNames, nameAt, type NameCandidate, type NamePlacement } from "./nameLayout";
import { NAME_TAG, personBadge, type PersonBadge } from "./personTag";

/** Names a little outside the picture keep their place, so they do not jump at the edge. */
const EDGE = 1.05;
/** Positions snap to half pixels: steady text while the camera glides. */
const SNAP_PER_PX = 2;

export type TaggedPerson = { text: string; local: boolean; status?: string; speaking?: boolean; handRaised?: boolean; x: number; y: number; z: number };
type Tag = { root: HTMLDivElement; badge: HTMLSpanElement; name: HTMLSpanElement; shown: boolean; width: number; height: number; text: string; icon: string; local: boolean; transform: string };

/** Where a point of the world is on the screen, or null when it is not in the picture. */
export function projectTag(point: Vector3, camera: Camera, widthPx: number, heightPx: number): { left: number; top: number } | null {
  const { x, y, z } = point.project(camera);
  if (!(Math.abs(x) <= EDGE && Math.abs(y) <= EDGE && Math.abs(z) <= 1)) return null;
  const snap = (value: number) => Math.round(value * SNAP_PER_PX) / SNAP_PER_PX;
  return { left: snap((x + 1) * 0.5 * widthPx), top: snap((1 - y) * 0.5 * heightPx) };
}

/** The name signs over people in the 3D view. They are page elements, so the text stays sharp at every distance. */
export class NameTags3d {
  private readonly layer = document.createElement("div");
  private readonly tags = new Map<string, Tag>();
  private readonly point = new Vector3();
  private hidden = false;
  /** The names in the picture, for presses. */
  private placed: ReadonlyMap<string, NamePlacement> = new Map();

  constructor(host: HTMLElement) {
    this.layer.className = "person-tags";
    this.layer.setAttribute("aria-hidden", "true");
    for (const [name, value] of Object.entries({ paper: NAME_TAG.paper, "own-paper": NAME_TAG.ownPaper, ink: NAME_TAG.ink, frame: NAME_TAG.frame, font: `${NAME_TAG.fontPx}px` }))
      this.layer.style.setProperty(`--tag-${name}`, value);
    host.appendChild(this.layer);
  }

  /** `people` gives everybody who is here; null for somebody whose name must not be seen now. */
  frame(camera: Camera, widthPx: number, heightPx: number, people: Iterable<readonly [string, TaggedPerson | null]>): void {
    this.hidden = false;
    const present = new Set<string>(), candidates = new Map<string, NameCandidate>();
    for (const [id, person] of people) {
      present.add(id);
      const place = person && projectTag(this.point.set(person.x, person.y, person.z), camera, widthPx, heightPx);
      if (!person || !place) continue;
      const tag = this.tags.get(id) ?? this.create(id);
      this.write(tag, person);
      candidates.set(id, { sessionId: id, text: person.text, xPx: place.left, topPx: place.top - tag.height, widthPx: tag.width, heightPx: tag.height,
        local: person.local, speaking: Boolean(person.speaking), handRaised: Boolean(person.handRaised) });
    }
    const placed = this.placed = new Map(layoutNames([...candidates.values()], { widthPx, heightPx }).map((place) => [place.sessionId, place]));
    for (const [id, tag] of this.tags) {
      if (!present.has(id)) { tag.root.remove(); this.tags.delete(id); continue; }
      const place = placed.get(id), person = candidates.get(id);
      // Without room for the name, the badge alone stays over the head.
      const badgeOnly = !place && Boolean(person && tag.icon);
      if (place) this.move(tag, `translate(${place.leftPx}px, ${place.topPx}px)`);
      else if (badgeOnly) this.move(tag, `translate(${person!.xPx}px, ${person!.topPx + person!.heightPx}px) translate(-50%, -100%)`);
      this.nameless(tag, badgeOnly);
      this.show(tag, Boolean(place) || badgeOnly);
    }
  }

  /** Whose name is at this place of the picture. Names lie over the scene but let every press through to it. */
  at(xPx: number, yPx: number): string | null {
    return nameAt(this.placed.values(), xPx, yPx);
  }

  hide(): void {
    if (this.hidden) return;
    for (const tag of this.tags.values()) this.show(tag, false);
    this.placed = new Map();
    this.hidden = true;
  }

  dispose(): void { this.layer.remove(); this.tags.clear(); }

  private create(id: string): Tag {
    const [root, badge, name] = [document.createElement("div"), document.createElement("span"), document.createElement("span")];
    root.className = "person-tag";
    badge.className = "person-tag-badge";
    name.className = "person-tag-name";
    badge.hidden = true;
    root.append(badge, name);
    this.layer.appendChild(root);
    const tag: Tag = { root, badge, name, shown: true, width: 0, height: 0, text: "", icon: "", local: false, transform: "" };
    this.tags.set(id, tag);
    return tag;
  }

  /** Touches the page only where something changed: with 100 people this runs 6,000 times a second. */
  private write(tag: Tag, person: TaggedPerson): void {
    const badge: PersonBadge | null = personBadge(person), icon = badge?.icon ?? "";
    if (tag.width > 0 && tag.text === person.text && tag.icon === icon && tag.local === person.local) return;
    this.show(tag, true); // an element that is not shown has no size
    this.nameless(tag, false);
    tag.name.textContent = tag.text = person.text;
    tag.badge.textContent = tag.icon = icon;
    tag.badge.hidden = !badge;
    tag.badge.style.backgroundColor = badge?.colour ?? "";
    tag.root.classList.toggle("is-own", tag.local = person.local);
    tag.width = tag.root.offsetWidth;
    tag.height = tag.root.offsetHeight;
  }

  private move(tag: Tag, transform: string): void {
    if (tag.transform !== transform) tag.root.style.transform = tag.transform = transform;
  }

  private nameless(tag: Tag, nameless: boolean): void {
    if (tag.name.hidden !== nameless) tag.name.hidden = nameless;
  }

  private show(tag: Tag, shown: boolean): void {
    if (tag.shown !== shown) tag.root.style.display = (tag.shown = shown) ? "" : "none";
  }
}
