import { writeFileSync } from 'node:fs';
import { dateKey } from '../app/daily.mts';
import { PLAYED, pin, pinned } from './lib/played.mts';
import { readJson } from './lib/args.mts';

const quiz = readJson('build/data/quiz.json');
const { days } = readJson(PLAYED);
const today = dateKey();
const now = pin(quiz, days, today);
writeFileSync(PLAYED, pinned(now));
console.log(`${Object.keys(now).length - Object.keys(days).length} days added, ${Object.keys(now).length} in all, through ${today}`);
