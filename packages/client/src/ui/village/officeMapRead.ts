import { readOfficeMapMessage } from "../officeMapUpdates";

export class OfficeMapRead {
  private generation = 0;
  private controller: AbortController | null = null;
  constructor(
    private readonly readMap: (signal: AbortSignal) => Promise<unknown>,
    private readonly knownDeskVersion: () => number,
    private readonly apply: (
      map: NonNullable<ReturnType<typeof readOfficeMapMessage>>,
    ) => void,
    private readonly knownState: () => unknown = () => null,
  ) {}
  async refresh(): Promise<void> {
    this.controller?.abort();
    const generation = ++this.generation,
      controller = (this.controller = new AbortController()),
      stateAtStart = this.knownState();
    try {
      const map = readOfficeMapMessage(await this.readMap(controller.signal));
      if (
        !controller.signal.aborted &&
        generation === this.generation &&
        map &&
        map.desksVersion >= this.knownDeskVersion() &&
        !(
          map.desksVersion === this.knownDeskVersion() &&
          this.knownState() !== stateAtStart
        )
      )
        this.apply(map);
    } catch {
      /* Realtime map delivery still applies; a failed read never replaces the shown map. */
    }
  }
  stop(): void {
    this.generation++;
    this.controller?.abort();
  }
}
