import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAUNCH, dailySet, laterKey } from '../app/daily.mts';
import { behind } from '../scripts/lib/live.mts';
import { SOONEST } from '../scripts/lib/made.mts';
import { record } from '../scripts/lib/record.mts';
import { fixture } from './fixture.mjs';

const TODAY = laterKey(LAUNCH, 30);
const dealOf = (quiz) => (day) => dailySet(quiz.items, day, quiz.decoys, quiz.made, quiz.played);

test('a site with the same data is not behind', () => {
  const quiz = { items: fixture(), decoys: [] };
  assert.deepEqual(behind(dealOf(quiz), dealOf(structuredClone(quiz)), TODAY, 10), []);
});

test('a site without a name that has joined is behind from the day after the last one recorded', () => {
  const live = { items: fixture(), decoys: [] };
  const p = [12.99, 55.61];
  const items = [...fixture(), { name: 'Bro ny', kind: 'bridge', label: 'Bro', point: p, geometry: { type: 'Point', coordinates: p } }];
  const main = { items, decoys: [], played: record({}, dealOf(live), TODAY) };
  const days = behind(dealOf(live), dealOf(main), TODAY, 30);
  assert.equal(days[0], laterKey(TODAY, SOONEST + 1));
  assert.ok(days.length > 20, String(days.length));
});

test('a site whose options for a day differ is behind that day, though the names are the same', () => {
  const live = { items: fixture(), decoys: [] };
  const main = structuredClone(live);
  const set = dailySet(live.items, TODAY);
  const day = (deal) => (key) => (key === TODAY ? deal(key).map((q) => (q.options ? { ...q, options: [...q.options].reverse() } : q)) : deal(key));
  assert.ok(set.some((q) => q.options));
  assert.deepEqual(behind(dealOf(live), day(dealOf(main)), TODAY, 5), [TODAY]);
});

test('a site that cannot deal a day is behind that day', () => {
  const quiz = { items: fixture(), decoys: [] };
  const broken = (key) => { if (key === TODAY) throw new Error('no deal'); return dealOf(quiz)(key); };
  assert.deepEqual(behind(broken, dealOf(quiz), TODAY, 5), [TODAY]);
});
