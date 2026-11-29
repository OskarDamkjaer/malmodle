import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { PIN } from '../scripts/lib/clip.mts';
import { PIPELINE, PROSE, devAssetsTag, read, sources } from '../scripts/lib/dev-assets.mts';

test('the map data release covers every step of the workflow that builds it', () => {
  const workflow = readFileSync('.github/workflows/build-map-data.yml', 'utf8');
  const steps = workflow.slice(workflow.indexOf('name: Build the map data'), workflow.indexOf('name: Pack the map data'));
  const run = [...steps.matchAll(/scripts\/[\w-]+\.(?:mjs|sh)/g)].map(([path]) => path).filter((p) => p !== 'scripts/build-quiz.mjs');
  assert.deepEqual([...new Set(run)].sort(), [...PIPELINE].sort());
});

test('the map data release is named after what the pipeline reads', () => {
  const read = sources();
  for (const file of [...PIPELINE, 'places/places.json', 'learn/bridges.json', 'config/bbox.json', PIN, 'scripts/fetch-clip.mjs', 'app/geo.mts', 'scripts/lib/geo.mts', 'scripts/lib/map/basemap.mts', 'scripts/lib/map/districts.mts', 'scripts/lib/map/streets.mts', 'scripts/lib/map/shapes.mts', 'scripts/lib/map/osmium.mts']) {
    assert.ok(read.includes(file), file);
  }
  assert.ok(!read.some((file) => /^(data|build)\//.test(file)));
  assert.ok(!read.some((file) => file.startsWith('types/')), 'a type cannot change what is built');
  assert.match(devAssetsTag(), /^dev-assets-[0-9a-f]{12}$/);
});

test('a new description or link leaves the map data release as it is, and a new shape does not', () => {
  const place = { name: 'Kaféet', osm: ['node/1'], lat: 55.6, lon: 13, description: 'Ett kafé.', source: 'https://example.org', verified: true, why: 'Known.' };
  const doc = (p) => JSON.stringify({ places: [p] }, null, 1);
  assert.equal(read('places.json', doc({ ...place, description: 'Ett annat kafé.', source: null, verified: false, why: '' })), read('places.json', doc(place)));
  assert.notEqual(read('places.json', doc({ ...place, osm: ['node/2'] })), read('places.json', doc(place)));
  assert.notEqual(read('places.json', doc({ ...place, lat: 55.7 })), read('places.json', doc(place)));
  assert.equal(read('build.mjs', 'const description = 1;'), 'const description = 1;');
  for (const script of sources().filter((file) => /^scripts\/(build-|lib\/map\/)/.test(file))) {
    const text = readFileSync(script, 'utf8');
    for (const field of PROSE) assert.doesNotMatch(text, new RegExp(`\\b${field}\\b`), `${script} reads ${field}`);
  }
});

test('another clip is another map data release, and the build reads OpenStreetMap from the pinned clip alone', () => {
  const pin = { description: 'The clip.', date: '2026-11-21', sha256: 'a'.repeat(64) };
  const doc = (p) => JSON.stringify(p, null, 2);
  assert.notEqual(read(PIN, doc({ ...pin, sha256: 'b'.repeat(64) })), read(PIN, doc(pin)));
  assert.notEqual(read(PIN, doc({ ...pin, date: '2026-12-21' })), read(PIN, doc(pin)));
  assert.equal(read(PIN, doc({ ...pin, description: 'The same clip.' })), read(PIN, doc(pin)));
  assert.match(readFileSync('scripts/lib/map/basemap.mts', 'utf8'), /\n  run\(process\.execPath, 'scripts\/fetch-clip\.mjs'\);\n/);
  for (const script of sources().filter((file) => /^scripts\/(build-|lib\/map\/)/.test(file))) assert.doesNotMatch(readFileSync(script, 'utf8'), /geofabrik|osmium['"]?,? \[?['"]?extract/i, script);
});

test('the fetch and the workflow use the same release name', () => {
  assert.match(readFileSync('scripts/fetch-dev-assets.mjs', 'utf8'), /const TAG = devAssetsTag\(\);/);
  assert.match(readFileSync('.github/workflows/build-map-data.yml', 'utf8'), /m\.devAssetsTag\(\)/);
});

const workflow = (name) => readFileSync(`.github/workflows/${name}.yml`, 'utf8');
const stepsOf = (text) => text.slice(text.indexOf('    steps:\n')).split(/\n(?=      - )/).slice(1);

test('the map data is built only when the release its inputs name is missing', () => {
  const steps = stepsOf(workflow('build-map-data'));
  const find = steps.findIndex((step) => step.includes('id: release'));
  assert.match(steps[find], /gh release view "\$tag" [^\n]*; then\n\s+echo "missing=false"[^\n]*\n\s+else\n\s+echo "missing=true"/);
  assert.ok(steps.length > find + 4);
  for (const step of steps.slice(find + 1)) assert.match(step, /\n        if: steps\.release\.outputs\.missing == 'true'\n|^      - if: steps\.release\.outputs\.missing == 'true'\n/, step);
  for (const step of steps.slice(0, find)) assert.match(step, /actions\/(checkout|setup-node)@/);
  assert.match(workflow('build-map-data'), /\n      built: \$\{\{ steps\.release\.outputs\.missing \}\}\n/);
});

test('the Check tests against the map data its run built, and publishes nothing', () => {
  const check = workflow('check');
  assert.match(check, /\n  map-data:\n    name: Map data\n    uses: \.\/\.github\/workflows\/build-map-data\.yml\n/);
  assert.match(check, /\n  test:\n    name: Test\n    needs: map-data\n/);
  for (const name of ['check', 'build-map-data']) {
    assert.doesNotMatch(workflow(name), /: write\b/, name);
    assert.doesNotMatch(workflow(name), /gh release (create|upload|edit|delete)|clip\.mjs/, name);
  }
  const steps = stepsOf(check);
  const taken = steps.filter((step) => step.includes("if: needs.map-data.outputs.built == 'true'"));
  assert.equal(taken.length, 2);
  assert.match(taken[0], /actions\/download-artifact@[0-9a-f]{40}/);
  assert.match(taken[1], /sha256sum --check\n\s+tar xzf dev-assets\.tar\.gz\n/);
  assert.ok(steps.indexOf(taken[1]) < steps.findIndex((step) => step.includes('scripts/prepare.mjs')));
  const fetch = readFileSync('scripts/fetch-dev-assets.mjs', 'utf8');
  const stamp = fetch.match(/const STAMP = '([^']+)'/)[1];
  assert.ok(taken[1].includes(`echo "$TAG" > ${stamp}\n`));
  assert.match(taken[1], /TAG: \$\{\{ needs\.map-data\.outputs\.tag \}\}/);
  assert.match(fetch, /if \(allPresent\(\) && stamp === TAG\) \{/);
});

test('what is packed is what the fetch expects, and the same archive is the artifact and the release', () => {
  const build = workflow('build-map-data');
  const packed = build.slice(build.indexOf('name: Pack the map data'), build.indexOf('sha256sum dev-assets.tar.gz'));
  const fetch = readFileSync('scripts/fetch-dev-assets.mjs', 'utf8');
  const expected = [...fetch.slice(fetch.indexOf('const CHECKS'), fetch.indexOf('];')).matchAll(/'([^']+)'/g)].map(([, file]) => file);
  assert.deepEqual([...packed.matchAll(/(?:build|data)\/[\w./-]+/g)].map(([file]) => file).sort(), expected.sort());
  assert.match(build, /name: map-data\n\s+path: \|\n\s+dev-assets\.tar\.gz\n\s+dev-assets\.tar\.gz\.sha256\n/);
  const [, publish] = workflow('map-data').split('\n  publish:\n');
  assert.match(publish, /^    needs: build\n    if: needs\.build\.outputs\.built == 'true'\n/);
  assert.match(publish, /download-artifact@[0-9a-f]{40}[^\n]*\n\s+with:\n\s+name: map-data\n/);
  assert.match(publish, /gh release create "\$TAG" dev-assets\.tar\.gz dev-assets\.tar\.gz\.sha256 /);
  assert.match(publish, /TAG: \$\{\{ needs\.build\.outputs\.tag \}\}/);
  assert.match(workflow('candidate'), /\n  map-data:\n    permissions:\n      contents: write\n    uses: \.\/\.github\/workflows\/map-data\.yml\n/);
});

test('an unquoted path in a pipeline script counts as an input', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dev-assets-'));
  mkdirSync(join(dir, 'scripts/lib'), { recursive: true });
  mkdirSync(join(dir, 'config'));
  for (const file of ['scripts/build-districts.mjs', 'scripts/build-streets.mjs', 'scripts/build-shapes.mjs']) writeFileSync(join(dir, file), '');
  writeFileSync(join(dir, 'scripts/build-basemap.mjs'), 'STYLE=config/layers.yml\n');
  writeFileSync(join(dir, 'config/layers.yml'), 'x');
  const script = `import('${join(process.cwd(), 'scripts/lib/dev-assets.mts')}').then((m) => console.log(JSON.stringify(m.sources())))`;
  const found = JSON.parse(execFileSync(process.execPath, ['-e', script], { cwd: dir, encoding: 'utf8' }));
  assert.ok(found.includes('config/layers.yml'), found.join(', '));
});
