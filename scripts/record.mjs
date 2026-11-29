import { writeFileSync } from 'node:fs';
import { dateKey } from '../app/daily.mts';
import { atBase, dataTouched, dealOf, isCommit } from './lib/base.mts';
import { PLAYED, lastOf, reach, record, recordProblems, written } from './lib/record.mts';
import { arg, args, readJson } from './lib/args.mts';

const base = arg('--base', 'origin/main');
const check = args.includes('--check');
const dry = args.includes('--dry');
const today = dateKey();

if (!base || !isCommit(base)) {
  console.error(`record: ${base ?? '--base'} is not a commit here; fetch it first`);
  process.exit(1);
}

const { days } = readJson(PLAYED);

if (check && !dataTouched(base).length) {
  console.log(`record: the data is as on ${base}, so the ${Object.keys(days).length} days recorded through ${lastOf(days)} stand`);
  process.exit(0);
}

const names = new Set(readJson('build/data/quiz.json').items.map((it) => it.name));
const { now, problems } = await atBase(base, [[]], async (there) => {
  const deal = await dealOf(there);
  const now = check ? days : record(days, deal, today);
  return { now, problems: recordProblems(now, deal, names, today) };
});

if (problems.length) {
  console.error(`record: compared with ${base} on ${today}`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

const added = Object.keys(now).length - Object.keys(days).length;
if (check) console.log(`record: the ${Object.keys(now).length} days recorded are what ${base} deals, and reach ${lastOf(now)}, ${reach(today)} or later`);
else if (dry) console.log(`record: ${added} days to record as ${base} deals them, through ${lastOf(now)}. Nothing written (--dry).`);
else {
  writeFileSync(PLAYED, written(now));
  console.log(`record: ${added} days recorded as ${base} deals them, ${Object.keys(now).length} in all, through ${lastOf(now)}. Written: ${PLAYED}.`);
  console.log('Every day after it is dealt from the data as it is. Rebuild with node scripts/build-quiz.mjs.');
}
