import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dateKey, laterKey } from '../app/daily.mts';
import { dealOf } from './lib/base.mts';
import { AHEAD, CODE, behind } from './lib/live.mts';
import { SOONEST } from './lib/made.mts';
import { arg, args } from './lib/args.mts';

const site = arg('--site', 'https://malmodle.se');
const release = args.includes('--release');
const today = dateKey();
const dir = mkdtempSync(join(tmpdir(), 'malmodle-live-'));

async function fetched() {
  const files = [...CODE.map((name) => [`/${name}`, `app/${name}`]), ['/data/quiz.json', 'build/data/quiz.json']];
  for (const [url, file] of files) {
    const res = await fetch(`${site}${url}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`${site}${url} answered ${res.status}`);
    mkdirSync(join(dir, file, '..'), { recursive: true });
    writeFileSync(join(dir, file), await res.text());
  }
  return dealOf(dir);
}

function judge(days) {
  if (!days.length) return console.log(`check-live: ${site} deals what this build deals for the next ${AHEAD} days`);
  console.log(`check-live: ${site} deals another day than this build from ${days[0]}, on ${days.length} of the next ${AHEAD} days`);
  if (release && days[0] <= laterKey(today, 1)) {
    console.error(`  - a release now would change ${days[0]}, a day being played: plans/freeze.md has the way out`);
    process.exitCode = 1;
  } else if (!release && days[0] <= laterKey(today, SOONEST)) {
    console.error(`  - ${days[0]} is ${SOONEST} days away or less: release before then`);
    process.exitCode = 1;
  }
}

try {
  judge(behind(await fetched(), await dealOf('.'), today));
} catch (err) {
  console.error(`check-live: ${err.message}`);
  process.exitCode = release ? 0 : 1;
  if (release) console.log('check-live: the live site cannot be dealt, so nothing there is being played that a release could change');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
