import { dateKey } from '../app/daily.mts';
import { atBase, dataTouched } from './lib/base.mts';
import { differs, proofOf } from './lib/proof.mts';
import { arg } from './lib/args.mts';

const base = arg('--base', 'origin/main');
const today = dateKey();

const touched = dataTouched(base);
if (touched.length) {
  console.log(`proof: the data differs from ${base} (${touched.slice(0, 3).join(', ')}${touched.length > 3 ? ', …' : ''}), so the game is meant to; node scripts/record.mjs --check holds the days recorded`);
  process.exit(0);
}

const before = await atBase(base, [[], ['--all', '--out', 'build/data/quiz-all.json']], (there) => proofOf(there, today));
const changed = differs(before, await proofOf('.', today));
if (changed.length) {
  console.error(`proof: this build is not the game ${base} builds`);
  for (const what of changed) console.error(`  - ${what}`);
  process.exit(1);
}
console.log(`proof: the game ${base} builds, from the data files to what every day through ${Object.keys(before.days).at(-1)} asks, shows and scores`);
