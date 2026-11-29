import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DECKS, laterKey, targetsOn } from '../app/daily.mts';
import { coreWritten, move, pendingWritten, pick, placesWritten, undescribed } from './lib/join.mts';
import { lastOf } from './lib/record.mts';
import { buildQuiz } from './lib/rebuild.mts';
import { readJson } from './lib/args.mts';

const CORE = 'learn/core.json';
const PENDING = 'learn/pending.json';
const PLACES = 'places/places.json';
const AHEAD = 60;
const USAGE = 'usage: node scripts/join.mjs [areas] [streets] [bridges] [landmarks] [--names "A, B"] [--dry]';

const args = process.argv.slice(2);
const option = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1] ?? ''; };
const named = option('--names');
const dry = args.includes('--dry');
const sections = args.filter((a) => a !== '--dry');

const dir = mkdtempSync(join(tmpdir(), 'malmodle-join-'));

function run() {
  const unknown = sections.filter((a) => a.startsWith('-'));
  if (unknown.length || named === '') throw new Error(USAGE);

  const pendingDoc = readJson(PENDING);
  const picked = pick(pendingDoc, sections, named ? named.split(',').map((n) => n.trim()).filter(Boolean) : []);
  const joining = new Set(Object.values(picked).flat());

  const missing = undescribed(picked, { about: readJson('learn/about.json'), streets: readJson('learn/streets.json'), bridges: readJson('learn/bridges.json'), pending: pendingDoc });
  if (missing.length) throw new Error(missing.join('\n'));

  const moved = move({ core: readJson(CORE), pending: pendingDoc, places: readJson(PLACES) }, picked);
  const files = {
    [CORE]: coreWritten(moved.core),
    [PENDING]: pendingWritten(moved.pending),
    ...(picked.landmarks && { [PLACES]: placesWritten(moved.places) }),
  };
  writeFileSync(join(dir, 'core.json'), files[CORE]);
  writeFileSync(join(dir, 'pending.json'), files[PENDING]);
  writeFileSync(join(dir, 'places.json'), placesWritten(moved.places));
  const after = buildQuiz(join(dir, 'after.json'), '--core', join(dir, 'core.json'), '--pending', join(dir, 'pending.json'), '--places', join(dir, 'places.json'));

  console.log(`${joining.size} names join:`);
  for (const [deck, has] of Object.entries(DECKS)) {
    const fresh = after.items.filter((it) => has(it) && joining.has(it.name)).length;
    if (fresh) console.log(`  ${deck.padEnd(7)} ${String(fresh).padStart(3)} new, ${after.items.filter(has).length} in the deck`);
  }

  const start = laterKey(lastOf(after.played ?? {}), 1);
  const first = new Map();
  for (let n = 0; n < AHEAD; n++) {
    const key = laterKey(start, n);
    for (const it of targetsOn(after.items, key, after.made, after.played)) if (joining.has(it.name) && !first.has(it.name)) first.set(it.name, key);
  }
  console.log(`\nFirst asked, if the record ended where it ends now and the ${AHEAD} days from ${start} were dealt with them:`);
  const byDay = Map.groupBy(first.keys(), (name) => first.get(name));
  for (const [key, names] of byDay) console.log(`  ${key}  ${names.join(', ')}`);
  const unasked = [...joining].filter((name) => !first.has(name));
  console.log(unasked.length ? `Not asked within those ${AHEAD} days: ${unasked.join(', ')}` : `Every one is asked within those ${AHEAD} days.`);

  if (dry) console.log(`\nNothing written (--dry).`);
  else {
    for (const [file, text] of Object.entries(files)) writeFileSync(file, text);
    console.log(`\nWritten: ${Object.keys(files).join(', ')}.`);
  }
  console.log(`\nLeft to do:
  node scripts/record.mjs
  node scripts/build-quiz.mjs
  node scripts/build-quiz.mjs --all --out build/data/quiz-all.json
  node --test 'test/*.test.mjs'
  commit, open a pull request and merge it; the names are in play from the first day after the record`);
  if (picked.landmarks) console.log(`  ${PLACES} is an input of the map data, so the Check fails at the fetch until a release for the new inputs is published (CONTRIBUTING.md)`);
}

try {
  run();
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
