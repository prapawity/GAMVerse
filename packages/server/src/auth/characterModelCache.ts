/** Memory for the uploaded characters people load most. A morning in one office needs a few files of up to 15 MB. */
export const MODEL_CACHE_BYTES = 100 * 1024 * 1024;

type Entry = { bytes: Buffer };

/**
 * Keeps the most recently used files up to a number of bytes. People who ask for the same file at the same moment
 * share one read from the database. An id never changes its content, so nothing has to be refreshed.
 */
export function createModelCache(read: (id: string) => Promise<Buffer | null>, maxBytes = MODEL_CACHE_BYTES) {
  const kept = new Map<string, Entry>();
  const loading = new Map<string, Promise<Buffer | null>>();
  let used = 0;
  const drop = (id: string) => { const entry = kept.get(id); if (entry) { kept.delete(id); used -= entry.bytes.length; } };
  const keep = (id: string, bytes: Buffer) => {
    if (bytes.length > maxBytes) return;
    drop(id);
    kept.set(id, { bytes });
    used += bytes.length;
    for (const oldest of kept.keys()) { if (used <= maxBytes) break; drop(oldest); }
  };
  return {
    async get(id: string): Promise<Buffer | null> {
      const entry = kept.get(id);
      if (entry) { kept.delete(id); kept.set(id, entry); return entry.bytes; }
      const running = loading.get(id);
      if (running) return running;
      const load: Promise<Buffer | null> = read(id).then((bytes) => {
        // Not kept when the file was deleted while it was read.
        if (bytes && loading.get(id) === load) keep(id, bytes);
        return bytes;
      }).finally(() => { if (loading.get(id) === load) loading.delete(id); });
      loading.set(id, load);
      return load;
    },
    forget(id: string) { drop(id); loading.delete(id); },
    usedBytes: () => used,
  };
}
