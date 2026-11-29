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
