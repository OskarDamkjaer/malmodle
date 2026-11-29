import { existsSync, readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

const TYPED = { '.mjs': '.mts', '.js': '.ts' };

const BUILT = Object.fromEntries(Object.entries(TYPED).map(([built, typed]) => [typed, built]));
const END = /\.(mts|ts)$/;
const CODE = /\.(mjs|js)$/;
const FROM = /(\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{0,2}\/[^'"\n]+?)\.(mts|ts)\2/g;

export const builtName = (file) => file.replace(END, (end) => BUILT[end]);

export const typedName = (file) => {
  const end = Object.keys(TYPED).find((e) => file.endsWith(e));
  return end ? `${file.slice(0, -end.length)}${TYPED[end]}` : null;
};

export const isTyped = (file) => END.test(file) && !file.endsWith('.d.ts') && !file.endsWith('.d.mts');

export const untyped = (source) => stripTypeScriptTypes(source, { mode: 'strip' });

export const renamed = (source) => source.replace(FROM, (_, lead, quote, path, end) => `${lead}${quote}${path}${BUILT[`.${end}`]}${quote}`);

export function sourceFor(file) {
  if (existsSync(file)) return file;
  const typed = typedName(file);
  return typed && existsSync(typed) ? typed : null;
}

export function built(file) {
  if (isTyped(file)) return renamed(untyped(readFileSync(file, 'utf8')));
  if (!CODE.test(file)) return readFileSync(file);
  const source = readFileSync(file, 'utf8');
  const out = renamed(source);
  return out === source ? readFileSync(file) : out;
}
