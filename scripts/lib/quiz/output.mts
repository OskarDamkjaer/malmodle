import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Decoy } from '../../../types/game.ts';
import type { Quiz } from '../../../types/data.ts';

export function quitOn(problems: string[]): void {
  if (!problems.length) return;
  console.error(`build-quiz: ${problems.length} problem(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

export async function writeQuiz(file: string, out: Quiz & { decoys: Decoy[] }): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(out));
  const kinds = [...new Set(out.items.map((it) => it.kind))];
  console.log(`build-quiz → ${file} (${(JSON.stringify(out).length / 1024).toFixed(0)} KB)`);
  for (const kind of kinds) console.log(`  ${kind.padEnd(9)} ${out.items.filter((it) => it.kind === kind).length}`);
  console.log(`  ${'decoy'.padEnd(9)} ${out.decoys.length}`);
  if (out.made) console.log(`  ${'made'.padEnd(9)} ${Object.keys(out.made).length}`);
  if (out.played) console.log(`  ${'played'.padEnd(9)} ${Object.keys(out.played).length}, through ${Object.keys(out.played).at(-1)}`);
}
