import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

export const PIPELINE = [
  'scripts/build-basemap.mjs',
  'scripts/build-districts.mjs',
  'scripts/build-streets.mjs',
  'scripts/build-shapes.mjs',
];

const MADE = /^(data|build|tools)\//;
const TYPES = /^import type [^;]*;$/gm;
const IMPORT = /from '(\.{1,2}\/[^']+)'/g;
const PATH = /(?:^|[\s'"`(=:,])(?:\.\/)?([a-z][\w-]*\/[\w./-]+\.\w+)/gm;

export function sources(): string[] {
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = readFileSync(file, 'utf8').replace(TYPES, '');
    for (const [, rel] of text.matchAll(IMPORT)) visit(normalize(join(dirname(file), rel)));
    for (const [, path] of text.matchAll(PATH)) if (!MADE.test(path) && existsSync(path)) visit(path);
  };
  PIPELINE.forEach(visit);
  return [...seen].sort();
}

export const PROSE = ['description', 'source', 'verified', 'why'];

export function read(file: string, text = readFileSync(file, 'utf8')): string {
  if (!file.endsWith('.json')) return text;
  return JSON.stringify(JSON.parse(text), (key, value) => (PROSE.includes(key) ? undefined : value));
}

export function devAssetsTag(): string {
  const hash = createHash('sha256');
  for (const file of sources()) hash.update(`${file}\0`).update(read(file)).update('\0');
  return `dev-assets-${hash.digest('hex').slice(0, 12)}`;
}
