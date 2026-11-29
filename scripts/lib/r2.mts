type Stored = { body: string, httpMetadata: object, uploaded: Date };
type Put = { httpMetadata?: object, onlyIf?: { uploadedBefore?: Date } };

export function localR2() {
  const objects = new Map<string, Stored>();
  return {
    async put(key: string, body: unknown, { httpMetadata = {}, onlyIf = {} }: Put = {}): Promise<Stored | null> {
      const old = objects.get(key);
      if (old && onlyIf.uploadedBefore && old.uploaded >= onlyIf.uploadedBefore) return null;
      const object = { body: String(body), httpMetadata, uploaded: onlyIf.uploadedBefore ?? new Date() };
      objects.set(key, object);
      return object;
    },
    async get(key: string): Promise<Stored | null> {
      return objects.get(key) ?? null;
    },
  };
}
