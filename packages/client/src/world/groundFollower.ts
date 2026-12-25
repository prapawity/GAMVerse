/** People climb a step within about a tenth of a second instead of jumping onto it. */
const CLIMB_PER_S = 16, CLIMBED_M = 0.004;

/** Height at which each person is drawn while the ground under them goes up and down. */
export class GroundFollower {
  private readonly heights = new Map<string, number>();
  follow(id: string, groundM: number, deltaS: number): number {
    const before = this.heights.get(id) ?? groundM, next = before + (groundM - before) * (1 - Math.exp(-CLIMB_PER_S * deltaS)), height = Math.abs(groundM - next) < CLIMBED_M ? groundM : next;
    this.heights.set(id, height);
    return height;
  }
  forget(id: string): void { this.heights.delete(id); }
  clear(): void { this.heights.clear(); }
}
