import { arg, args } from './lib/args.mts';
import { assemble, chosenFrom } from './lib/quiz/assemble.mts';
import { decoysFor } from './lib/quiz/decoys.mts';
import { readInputs } from './lib/quiz/inputs.mts';
import { quitOn, writeQuiz } from './lib/quiz/output.mts';

const outFile = arg('--out', 'build/data/quiz.json');
const archive = arg('--pmtiles', 'data/cache/malmo.pmtiles');
const everything = args.includes('--all');

const docs = readInputs({
  places: arg('--places', 'places/places.json'),
  core: arg('--core', 'learn/core.json'),
  pending: arg('--pending', 'learn/pending.json'),
  days: arg('--days', 'learn/days.json'),
  played: arg('--played', 'learn/played.json'),
});

const problems = [];
const game = assemble(docs, { archive, everything }, (msg) => problems.push(msg));
quitOn(problems);

const items = chosenFrom(game, everything);
const decoys = decoysFor(game, docs, everything);
const made = Object.keys(game.made).length ? game.made : undefined;
const played = !everything && Object.keys(game.played).length ? game.played : undefined;
await writeQuiz(outFile, { items, decoys, ...(made && { made }), ...(played && { played }) });
