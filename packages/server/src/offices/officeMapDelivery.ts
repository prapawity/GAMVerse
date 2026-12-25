import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { MAP_REVISION_EVENT, readOfficeJoinOptions, type MapPropsPatch } from "@gammyverse/shared";

/** A larger change is loaded over HTTP: on a slow line it would hold back everything behind it on the office line. */
export const LINE_PATCH_LIMIT_BYTES = 16 * 1024;
const compress = promisify(gzip);

type MapMessage = { config: unknown; configVersion: number; desksVersion: number; revision: number };
type Reader = { sessionId: string; send(event: string, payload: unknown): void };
type Broadcast = (event: string, payload: unknown, options?: { except: Reader[] }) => void;
export type PackedMap = { plain: Buffer; gzip: Buffer };

/**
 * How the map reaches the browsers. The whole map is about 450 kB: sent over the office line it holds back the signs of
 * life for so long that a slow line looks dead. So a browser is told the number of the newest map and loads it over
 * HTTP, compressed. A page of an older release still gets the map itself.
 */
export class OfficeMapDelivery {
  private readonly byHttp = new Set<string>();
  private packed: { revision: number; map: Promise<PackedMap> } | undefined;

  constructor(private readonly newest: () => MapMessage) {}

  joined(client: Reader, options: unknown) {
    if (readOfficeJoinOptions(options)?.mapByHttp) this.byHttp.add(client.sessionId);
    this.tell(client);
  }
  left(sessionId: string) { this.byHttp.delete(sessionId); }

  /** `patch` holds the furniture that changed, or is null for a change of anything else. */
  changed(clients: readonly Reader[], broadcast: Broadcast, patch: MapPropsPatch | null) {
    const byHttp = clients.filter(client => this.byHttp.has(client.sessionId));
    if (patch && Buffer.byteLength(JSON.stringify(patch)) <= LINE_PATCH_LIMIT_BYTES) { broadcast("props-changed", patch); return; }
    for (const client of byHttp) this.tell(client);
    const everybodyByHttp = clients.length > 0 && byHttp.length === clients.length;
    if (!everybodyByHttp) broadcast(patch ? "props-changed" : "office-map", patch ?? this.newest(), { except: byHttp });
  }

  /** The newest map, packed once for everybody. */
  read(): Promise<PackedMap> {
    const of = this.newest(), packed = this.packed;
    // Every change of the map or of a desk owner gives a new number.
    if (packed?.revision === of.revision) return packed.map;
    const plain = Buffer.from(JSON.stringify(of));
    const map = compress(plain).then(bytes => ({ plain, gzip: bytes }));
    this.packed = { revision: of.revision, map };
    return map;
  }

  private tell(client: Reader) {
    if (this.byHttp.has(client.sessionId)) client.send(MAP_REVISION_EVENT, { revision: this.newest().revision });
    else client.send("office-map", this.newest());
  }
}
