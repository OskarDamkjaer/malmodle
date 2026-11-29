import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dateKey } from '../app/daily.mts';
import { PIN } from './lib/clip.mts';
import { DATA, differs, proofOf } from './lib/proof.mts';
import { arg } from './lib/args.mts';

const base = arg('--base', 'origin/main');
const today = dateKey();
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' });

const touched = git('diff', '--name-only', base, '--').split('\n').filter((file) => file !== PIN && DATA.some((dir) => file.startsWith(dir)));
if (touched.length) {
  console.log(`proof: the data differs from ${base} (${touched.slice(0, 3).join(', ')}${touched.length > 3 ? ', …' : ''}), so the game is meant to`);
  process.exit(0);
}

const there = mkdtempSync(join(tmpdir(), 'proof-'));
git('worktree', 'add', '--detach', there, base);
let before;
try {
  const node = (...a) => execFileSync(process.execPath, a, { cwd: there, stdio: ['ignore', 'ignore', 'inherit'] });
  node('scripts/fetch-dev-assets.mjs');
  node('scripts/build-quiz.mjs');
  node('scripts/build-quiz.mjs', '--all', '--out', 'build/data/quiz-all.json');
  before = await proofOf(there, today);
} finally {
  git('worktree', 'remove', '--force', there);
}

const changed = differs(before, await proofOf('.', today));
if (changed.length) {
  console.error(`proof: this build is not the game ${base} builds`);
  for (const what of changed) console.error(`  - ${what}`);
  process.exit(1);
}
console.log(`proof: the game ${base} builds, from the data files to what every day through ${Object.keys(before.days).at(-1)} asks, shows and scores`);
