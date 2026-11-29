import { readFileSync } from 'node:fs';
import { dateKey, laterKey } from '../app/daily.mts';
import { AHEAD, behind } from './lib/live.mjs';
import { SOONEST } from './lib/made.mjs';

const args = process.argv.slice(2);
const arg = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const site = arg('--site', 'https://malmodle.se');
const file = arg('--quiz', 'build/data/quiz.json');

const res = await fetch(`${site}/data/quiz.json`, { cache: 'no-store' });
if (!res.ok) {
  console.error(`check-live: ${site}/data/quiz.json answered ${res.status}`);
  process.exit(1);
}
const live = await res.json();
const main = JSON.parse(readFileSync(file, 'utf8'));
const today = dateKey();
const days = behind(live, main, today);

if (!days.length) console.log(`check-live: ${site} deals the same sets as ${file} for the next ${AHEAD} days`);
else {
  console.log(`check-live: ${site} deals another set than ${file} from ${days[0]}, on ${days.length} of the next ${AHEAD} days`);
  if (days[0] <= laterKey(today, SOONEST)) {
    console.error(`  - ${days[0]} is ${SOONEST} days away or less: release before then`);
    process.exit(1);
  }
}
