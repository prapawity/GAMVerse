import { useMemo, useState, type ReactNode } from "react";
import { useWords } from "../words/useWords";
import { Button, Choice, Icon, Pages, Panel, SearchField, StateNote } from "../kit";
import { found } from "./placeList";
import { useFrame, useRoom, useWishes } from "./frameContext";
import type { Place } from "./frameState";

/** A search helps from this number of places on; a few are read faster than a name is typed. */
const SEARCH_FROM_PLACES = 8;
const KIND_WORDS = { shared: "places.shared", meeting: "places.meeting", team: "places.team", restroom: "places.restroom" } as const satisfies Record<Place["kind"], string>;

/** The two halves of this door: booking a room, and walking somewhere. */
export function RoomsTabs({ places, onChoose }: { places: boolean; onChoose(places: boolean): void }) {
  const say = useWords(), { phone } = useRoom();
  return <Choice<"book" | "walk"> look="tabs" name={say("rooms.title")} value={places ? "walk" : "book"} onChoose={(value) => onChoose(value === "walk")}
    answers={[{ value: "book", word: say(phone ? "rooms.bookShort" : "rooms.book"), icon: "calendar" }, { value: "walk", word: say(phone ? "places.titleShort" : "places.title"), icon: "walk" }]} />;
}

/** Everywhere one can walk to, with one button each: the cafe, the library, the gardens, the houses of the teams. */
export function PlacesPanel({ tabs, onClose }: { tabs: ReactNode; onClose(): void }) {
  const say = useWords(), wishes = useWishes(), places = useFrame((state) => state.places), [typed, setTyped] = useState("");
  const list = useMemo(() => found(places, typed), [places, typed]);
  return <Panel width="wide" title={say("rooms.title")} onClose={onClose}>
    {tabs}
    {places.length >= SEARCH_FROM_PLACES && <SearchField label={say("places.search")} value={typed} onChange={setTyped} />}
    {list.length === 0 ? <StateNote state="empty" title={say(typed.trim() ? "places.noneFound" : "places.none")} />
      : <Pages>{list.map((place) => <div key={place.id} className="f-place">
        <Icon name={place.kind === "team" ? "people" : place.kind === "meeting" ? "calendar" : "pin"} />
        <p><strong>{place.name}</strong><small>{say(KIND_WORDS[place.kind])}</small></p>
        <Button icon="walk" word={say("places.walk")} label={say("places.walkTo", { name: place.name })} onPress={() => wishes.goToRoom(place.id)} />
      </div>)}</Pages>}
  </Panel>;
}
