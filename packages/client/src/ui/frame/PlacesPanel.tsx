import "./socialPanels.css";
import { IconButton } from "../kit/IconButton";
import { useMemo, useState } from "react";
import { useWords } from "../words/useWords";
import { Choice, Icon, Pages, SearchField, StateNote } from "../kit";
import { found, type PlaceFilter } from "./placeList";
import { useFrame, useRoom, useWishes } from "./frameContext";
import type { Place } from "./frameState";

/** A search helps from this number of places on; a few are read faster than a name is typed. */
const SEARCH_FROM_PLACES = 8;
const KIND_WORDS = { shared: "places.shared", meeting: "places.meeting", team: "places.team", restroom: "places.restroom" } as const satisfies Record<Place["kind"], string>;

/** Keep the tab labels compact at all text sizes. */
export function RoomsTabs({ places, onChoose, appointments = false }: { places: boolean; appointments?: boolean; onChoose(places: boolean): void }) {
  const say = useWords(), wishes = useWishes(), { phone } = useRoom();
  return <Choice<"book" | "walk" | "appointments"> look="tabs" name={say("rooms.title")} value={appointments ? "appointments" : places ? "walk" : "book"} onChoose={(value) => value === "appointments" ? wishes.open("today") : onChoose(value === "walk")}
    answers={[{ value: "book", word: say("rooms.bookShort") }, { value: "walk", word: say("places.titleShort") }, { value: "appointments", word: say(phone ? "rooms.agenda" : "activities.appointments") }]} />;
}

/** Everywhere one can walk to, with one button each: the cafe, the library, the gardens, the houses of the teams. */
export function PlacesPanel() {
  const say = useWords(), wishes = useWishes(), places = useFrame((state) => state.places), [typed, setTyped] = useState(""), [filter, setFilter] = useState<PlaceFilter>("all");
  const numbered = places.some(place => place.teamNumber !== undefined);
  const list = useMemo(() => found(places, typed, numbered ? filter : "all"), [places, typed, filter, numbered]);
  return <>
    {numbered && <Choice<PlaceFilter> look="short" name={say("places.filter")} value={filter} onChoose={setFilter} answers={[
      { value: "all", word: say("places.all") }, { value: "team", word: say("places.teams") }, { value: "meeting", word: say("places.meetings") },
    ]} />}
    {places.length >= SEARCH_FROM_PLACES && <SearchField label={say("places.search")} value={typed} onChange={setTyped} />}
    {list.length === 0 ? <StateNote state="empty" title={say(typed.trim() ? "places.noneFound" : "places.none")} />
      : <Pages>{list.map((place) => <div key={place.id} className="f-place">
        <Icon name={place.kind === "team" ? "people" : place.kind === "meeting" ? "calendar" : "pin"} />
        <p><strong>{place.name}</strong>{place.kind !== "shared" && <small>{say(KIND_WORDS[place.kind])}</small>}</p>
        <IconButton icon="walk" word={say("places.walkTo", { name: place.name })} onPress={() => wishes.goToRoom(place.id)} />
      </div>)}</Pages>}
  </>;
}
