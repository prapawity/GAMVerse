import type { Person } from "./frameState";
export type PersonTool = "follow" | "desk" | "map" | "meet" | "speak" | "large" | "mic" | "camera" | "share";
export function personToolGroups(person: Pick<Person, "state" | "hasDesk">, partner: { mic: boolean; camera: boolean } | undefined, shares: boolean, mayAsk: boolean) {
  const here = person.state !== "off", busy = person.state === "busy" || person.state === "meeting";
  const navigation: PersonTool[] = [], contact: PersonTool[] = [], media: PersonTool[] = [];
  if (here) navigation.push("follow");
  if (person.hasDesk) navigation.push("desk");
  if (here) navigation.push("map");
  if (here && !busy) contact.push("meet");
  if (here && mayAsk) contact.push("speak");
  if (partner?.camera) media.push("large");
  if (partner?.mic) media.push("mic");
  if (partner?.camera) media.push("camera");
  if (partner && shares) media.push("share");
  return { navigation, contact, media };
}
