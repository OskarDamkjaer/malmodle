import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LAUNCH, dailySet, laterKey } from '../app/daily.mts';
import { coreWritten, move, pendingWritten, pick, placesWritten, undescribed } from '../scripts/lib/join.mts';
import { SOONEST } from '../scripts/lib/made.mts';
import { PLAYED, lastOf, reach, record, recordOf, recordProblems, written } from '../scripts/lib/record.mts';
import { playedDays } from '../scripts/lib/quiz/checks.mts';
import { fixture } from './fixture.mjs';

test('core.json, pending.json and places.json are written back byte for byte', () => {
  const core = readFileSync('learn/core.json', 'utf8');
  const pending = readFileSync('learn/pending.json', 'utf8');
  const places = readFileSync('places/places.json', 'utf8');
  assert.equal(coreWritten(JSON.parse(core)), core);
  assert.equal(pendingWritten(JSON.parse(pending)), pending);
  assert.equal(placesWritten(JSON.parse(places)), places);
});

const pending = {
  areas: ['Kroksbäck', 'Höja'],
  streets: ['Hamngatan', 'Östergatan'],
  bridges: ['Slussbron'],
  landmarks: [{ name: 'U3', category: 'byggnad', apart: 'Teknikens och sjöfartens hus' }, { name: 'Tanken', category: 'museum' }],
};

test('sections and names are picked in the order they wait', () => {
  assert.deepEqual(pick(pending, ['streets', 'areas'], []), { areas: ['Kroksbäck', 'Höja'], streets: ['Hamngatan', 'Östergatan'] });
  assert.deepEqual(pick(pending, [], ['Östergatan', 'Slussbron', 'Kroksbäck']), { areas: ['Kroksbäck'], streets: ['Östergatan'], bridges: ['Slussbron'] });
  assert.deepEqual(pick(pending, ['bridges'], ['Slussbron', 'Höja']), { areas: ['Höja'], bridges: ['Slussbron'] });
  assert.deepEqual(pick(pending, ['landmarks'], []), { landmarks: ['U3', 'Tanken'] });
  assert.deepEqual(pick(pending, [], ['Tanken', 'Höja']), { areas: ['Höja'], landmarks: ['Tanken'] });
});

test('names not waiting, unknown sections and an empty pick are refused', () => {
  assert.throws(() => pick(pending, [], ['Lugnet']), /Lugnet is not waiting/);
  assert.throws(() => pick(pending, ['parks'], []), /parks is not a section/);
  assert.throws(() => pick(pending, [], []), /name the sections/);
  assert.throws(() => pick({ ...pending, bridges: [] }, ['bridges'], []), /nothing waits in bridges/);
});

test('a name joins only with a verified description', () => {
  const docs = {
    about: { areas: { Kroksbäck: { text: 'Radhus.', source: null, verified: true }, Höja: { text: 'Villor.', source: null, verified: false } } },
    streets: { streets: [{ name: 'Hamngatan', description: null, verified: true }] },
    bridges: { bridges: [{ name: 'Slussbron', description: 'En bro.', verified: true }] },
  };
  assert.deepEqual(undescribed({ areas: ['Kroksbäck'], bridges: ['Slussbron'] }, docs), []);
  assert.deepEqual(undescribed({ areas: ['Kroksbäck', 'Höja', 'Annelund'], streets: ['Hamngatan'] }, docs), [
    'Höja\'s description in learn/about.json is not verified',
    'Annelund has no description in learn/about.json',
    'Hamngatan has no description in learn/streets.json',
  ]);
});

test('a place joins with a description, which it keeps in its own entry', () => {
  const docs = { pending: { landmarks: [{ name: 'U3', description: 'En ubåt.' }, { name: 'Tanken', description: null }] } };
  assert.deepEqual(undescribed({ landmarks: ['U3', 'Tanken'] }, docs), ['Tanken has no description in learn/pending.json']);
});

test('a batch leaves pending.json for the end of its section in core.json', () => {
  const core = { core: { areas: ['Lugnet'], streets: ['Adelgatan'], bridges: [] } };
  const moved = move({ core, pending }, { areas: ['Höja'], streets: ['Hamngatan'] });
  assert.deepEqual(moved.core, { core: { areas: ['Lugnet', 'Höja'], streets: ['Adelgatan', 'Hamngatan'], bridges: [] } });
  assert.deepEqual(moved.pending, { ...pending, areas: ['Kroksbäck'], streets: ['Östergatan'] });
  assert.deepEqual(move({ core: { core: { bridges: ['Ön'] } }, pending }, { bridges: ['Slussbron'] }).core, { core: { bridges: ['Ön', 'Slussbron'] } });
});

test('a place leaves pending.json whole for the end of places.json, and its name for core.json', () => {
  const core = { core: { areas: ['Lugnet'], landmarks: ['Stortorget'] } };
  const places = { places: [{ name: 'Stortorget', category: 'torg' }] };
  const moved = move({ core, pending, places }, { areas: ['Höja'], landmarks: ['U3'] });
  assert.deepEqual(moved.places, { places: [{ name: 'Stortorget', category: 'torg' }, pending.landmarks[0]] });
  assert.deepEqual(moved.pending.landmarks, [pending.landmarks[1]]);
  assert.deepEqual(moved.core, { core: { areas: ['Lugnet', 'Höja'], landmarks: ['Stortorget', 'U3'] } });
  assert.equal(move({ core, pending, places }, { areas: ['Höja'] }).places, places);
});

const items = fixture();
const TODAY = laterKey(LAUNCH, 20);
const names = new Set(items.map((it) => it.name));
const deal = (day) => dailySet(items, day);
const recorded = record({}, deal, TODAY);

test('recording reaches the days a release needs, and is written a question a line', () => {
  assert.equal(reach(TODAY), laterKey(TODAY, SOONEST));
  assert.equal(lastOf(recorded), reach(TODAY));
  assert.equal(lastOf({}), laterKey(LAUNCH, -1));
  assert.deepEqual(recorded[LAUNCH], recordOf(deal(LAUNCH)));
  const text = written(recorded);
  assert.deepEqual(JSON.parse(text), { days: recorded });
  assert.equal(text.split('\n').length, Object.keys(recorded).length * 12 + 5);
  assert.equal(written({}), '{\n  "days": {\n\n  }\n}\n');
});

test('the real record is written back byte for byte', () => {
  const text = readFileSync(PLAYED, 'utf8');
  assert.equal(written(JSON.parse(text).days), text);
});

test('a record as the base deals it, reaching far enough, passes', () => {
  assert.deepEqual(recordProblems(recorded, deal, names, TODAY), []);
  assert.deepEqual(recordProblems(record(recorded, (day) => dailySet(items, day, [], {}, recorded), laterKey(TODAY, 2)), (day) => dailySet(items, day, [], {}, recorded), names, laterKey(TODAY, 2)), []);
});

test('a record that ends too soon for a change of data fails', () => {
  const later = laterKey(TODAY, 1);
  assert.match(recordProblems(recorded, deal, names, later).join('\n'), new RegExp(`ends on ${reach(TODAY)}, and a change of data needs it to reach ${reach(later)}.*run node scripts/record\\.mjs`));
});

test('a recorded day that is not what the base deals fails, whether it was recorded before or is new', () => {
  const swapped = { ...recorded, [LAUNCH]: [...recorded[LAUNCH]].reverse() };
  assert.match(recordProblems(swapped, deal, names, TODAY).join('\n'), new RegExp(`not recorded as the base deals them: ${LAUNCH}$`));
  const fewer = items.filter((it) => it.name !== recorded[reach(TODAY)][0].target);
  const other = record({}, (day) => dailySet(fewer, day), TODAY);
  const found = recordProblems({ ...recorded, [reach(TODAY)]: other[reach(TODAY)] }, deal, names, TODAY).join('\n');
  assert.match(found, new RegExp(`not recorded as the base deals them: ${reach(TODAY)}$`, 'm'));
});

test('a name that is gone may be in a day that has passed, and not in one still to be played', () => {
  const coming = recorded[TODAY][0].target;
  const todays = new Set(Object.keys(recorded).filter((day) => day >= TODAY).flatMap((day) => recorded[day].flatMap((r) => [r.target, r.from, r.to])));
  const onlyPast = Object.keys(recorded).filter((day) => day < TODAY).flatMap((day) => recorded[day].map((r) => r.target)).find((name) => !todays.has(name));
  assert.deepEqual(recordProblems(recorded, deal, new Set([...names].filter((n) => n !== onlyPast)), TODAY), []);
  assert.match(recordProblems(recorded, deal, new Set([...names].filter((n) => n !== coming)), TODAY).join('\n'), new RegExp(`is recorded and still to be played, and asks what is not in the game: ${coming}`));
});

test('the build refuses a record that skips a day, is short of a question, or holds a made day as another day', () => {
  const problems = (days, made = {}) => { const found = []; playedDays({ days }, made, (p) => found.push(p)); return found; };
  const second = laterKey(LAUNCH, 1);
  const slots = recorded[second].map((r, i) => ({ target: r.target, type: r.type, seed: i }));
  assert.deepEqual(problems(recorded, { [second]: { by: null, slots } }), []);
  assert.equal(playedDays({ days: recorded }, {}, () => {}), recorded);
  const { [second]: skipped, ...rest } = recorded;
  assert.match(problems(rest)[0], new RegExp(`played.json: ${laterKey(LAUNCH, 2)} is not the day after the one before it`));
  assert.match(problems({ ...recorded, [second]: skipped.slice(1) }).join(), new RegExp(`${second} needs 10 questions`));
  assert.match(problems({ ...recorded, [second]: skipped.map((r) => ({ ...r, type: 'guess' })) }).join(), /guess is not a question type/);
  assert.match(problems(recorded, { [second]: { by: null, slots: [...slots].reverse() } }).join(), new RegExp(`days.json: ${second} is recorded in played.json as another day`));
});
