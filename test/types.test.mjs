import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const TSC = 'node_modules/.bin/tsc';

test('the types hold', { skip: !existsSync(TSC) && 'npm install has not been run' }, () => {
  const { stdout, status } = spawnSync(TSC, ['-p', '.'], { encoding: 'utf8' });
  assert.equal(stdout, '');
  assert.equal(status, 0);
});

const MISSING = /error TS(2304|2305|2307|2552|2613|2614|2724)\b/;

test('code that has no types yet names nothing that is not there', { skip: !existsSync(TSC) && 'npm install has not been run' }, () => {
  const { stdout } = spawnSync(TSC, ['-p', 'tsconfig.js.json'], { encoding: 'utf8' });
  assert.deepEqual(stdout.split('\n').filter((line) => MISSING.test(line)), []);
});
