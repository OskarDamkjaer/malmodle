import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sourceFor } from './strip.mts';
import type { Deal } from './record.mts';

const DATA = ['learn/', 'places/', 'landmarks/', 'config/'];

const git = (...a: string[]): string => execFileSync('git', a, { encoding: 'utf8' });

export const isCommit = (ref: string): boolean => {
  try { execFileSync('git', ['cat-file', '-e', `${ref}^{commit}`], { stdio: 'ignore' }); return true; } catch { return false; }
};

export const dataTouched = (base: string): string[] => git('diff', '--name-only', base, '--').split('\n').filter((file) => DATA.some((dir) => file.startsWith(dir)));

export async function atBase<T>(base: string, builds: string[][], read: (root: string) => Promise<T>): Promise<T> {
  const there = mkdtempSync(join(tmpdir(), 'base-'));
  git('worktree', 'add', '--detach', there, base);
  try {
    const node = (...a: string[]) => execFileSync(process.execPath, a, { cwd: there, stdio: ['ignore', 'ignore', 'inherit'] });
    node('scripts/fetch-dev-assets.mjs');
    for (const build of builds) node('scripts/build-quiz.mjs', ...build);
    return await read(there);
  } finally {
    git('worktree', 'remove', '--force', there);
  }
}

export async function dealOf(root: string): Promise<Deal> {
  const { dailySet } = await import(pathToFileURL(sourceFor(resolve(root, 'app/daily.mjs'))!).href);
  const quiz = JSON.parse(readFileSync(join(root, 'build/data/quiz.json'), 'utf8'));
  return (day) => dailySet(quiz.items, day, quiz.decoys ?? [], quiz.made, quiz.played);
}
