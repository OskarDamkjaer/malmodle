import { execFileSync } from 'node:child_process';
import type { Quiz } from '../../types/data.ts';
import { readJson } from './args.mts';

export function buildQuiz(out: string, ...extra: string[]): Quiz {
  try {
    execFileSync(process.execPath, ['scripts/build-quiz.mjs', '--out', out, ...extra], { stdio: 'pipe' });
  } catch (err) {
    throw new Error(`the quiz does not build:\n${String((err as { stderr: unknown }).stderr).trim()}`);
  }
  return readJson(out);
}
