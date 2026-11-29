import { createHash } from 'node:crypto';

export type Pin = { date: string, sha256: string };

export const PIN = 'config/osm.json';
export const CLIP = 'data/cache/malmo.osm.pbf';
export const ASSET = 'malmo.osm.pbf';

export const clipTag = (pin: Pin): string => `osm-${pin.date}`;

export const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

export function pinOf(doc: { date?: unknown, sha256?: unknown }): Pin {
  const { date, sha256: hash } = doc;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`${PIN} names no date`);
  if (typeof hash !== 'string' || !/^[0-9a-f]{64}$/.test(hash)) throw new Error(`${PIN} names no SHA-256`);
  return { date, sha256: hash };
}

export function clipOf(pin: Pin, asset: (tag: string, name: string) => Uint8Array): Uint8Array {
  const tag = clipTag(pin);
  const bytes = asset(tag, ASSET);
  const got = sha256(bytes);
  if (got !== pin.sha256) throw new Error(`${tag}/${ASSET} is not the clip ${PIN} names: expected ${pin.sha256}, got ${got}`);
  return bytes;
}
