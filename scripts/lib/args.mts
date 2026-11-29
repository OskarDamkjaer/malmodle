import { readFileSync } from 'node:fs';

export const args: string[] = process.argv.slice(2);

export function arg<T>(name: string, fallback: T): string | T {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : fallback;
}

export const readJson = (file: string): any => JSON.parse(readFileSync(file, 'utf8'));
