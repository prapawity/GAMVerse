/**
 * Who must be taken out of the media room now. In a planned restart everybody leaves the office at once, but the same
 * people talk on until their pages are back (voiceHold.ts in the client); only a revoked sign-in or right ends voice at once.
 */
export function leavingVoice(sessionIds: Iterable<string>, mediaIdentities: ReadonlyMap<string, string>, plannedStop: boolean, isRevoked: (sessionId: string) => boolean): string[] {
  return [...sessionIds].filter(id => !plannedStop || isRevoked(id)).flatMap(id => mediaIdentities.get(id) ?? []);
}
