import { JOURNEY_WORDS, MEET_WORDS, withName, type MeetNotice, type SeatOffer } from "@gammyverse/shared";
import type { JourneyView } from "./journeyTracker";

export type JourneyLineState = {
  journey: Pick<JourneyView, "active" | "sentence" | "problem">;
  /** News about somebody who was asked to come. */
  meet: MeetNotice | null;
  /** Any other short message of the office. */
  notice: string | null;
  seat: SeatOffer;
  seated: boolean;
};
export type JourneyLine = {
  sentence: string | null;
  button: { act: "stop" | "visit" | "sit" | "stand"; label: string } | null;
  /** What a press on Close puts away; null for what goes by itself. */
  close: "journey" | "meet" | null;
};

/** Good news about somebody who comes goes by itself; a problem stays until it is closed. */
export const NEWS_MS = 8_000;
export const isMeetProblem = (notice: MeetNotice) => notice.kind === "no-way" || notice.kind === "locked";

/** One sentence and one main button at a time: the own walk, then who comes, then everything else. */
export function journeyLine({ journey, meet, notice, seat, seated }: JourneyLineState): JourneyLine | null {
  if (journey.active) return { sentence: journey.sentence, button: { act: "stop", label: JOURNEY_WORDS.stop }, close: null };
  if (journey.problem) return { sentence: journey.sentence, button: null, close: "journey" };
  if (meet && isMeetProblem(meet)) return {
    sentence: withName(MEET_WORDS.notices[meet.kind], meet.name),
    button: meet.kind === "no-way" ? { act: "visit", label: withName(MEET_WORDS.walkThere, meet.name) } : null,
    close: "meet",
  };
  const sentence = (meet && withName(MEET_WORDS.notices[meet.kind], meet.name)) ?? notice ?? journey.sentence;
  const button = seated ? { act: "stand", label: JOURNEY_WORDS.stand } as const
    : seat ? { act: "sit", label: seat.lie ? JOURNEY_WORDS.lie : JOURNEY_WORDS.sit } as const : null;
  return sentence || button ? { sentence, button, close: null } : null;
}
