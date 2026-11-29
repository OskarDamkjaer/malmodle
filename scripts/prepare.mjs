import { spawnSync } from 'node:child_process';

const STEPS = [
  ['scripts/fetch-app-assets.mjs'],
  ['scripts/build-icons.mjs'],
  ['scripts/build-style.mjs'],
  ['scripts/fetch-dev-assets.mjs'],
  ['scripts/build-quiz.mjs'],
  ['scripts/build-quiz.mjs', '--all', '--out', 'build/data/quiz-all.json'],
];

for (const step of STEPS) {
  console.log(`prepare: node ${step.join(' ')}`);
  const { status } = spawnSync(process.execPath, step, { stdio: 'inherit' });
  if (status !== 0) {
    console.error(`prepare: node ${step.join(' ')} failed`);
    process.exit(status ?? 1);
  }
}
