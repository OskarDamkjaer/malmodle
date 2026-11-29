import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ASSET, PIN, clipOf, clipTag, pinOf, sha256 } from '../scripts/lib/clip.mts';
import { PIPELINE } from '../scripts/lib/dev-assets.mts';
import { READ, moved, report } from '../scripts/lib/moved.mts';

const bytes = Buffer.from('a clip');
const pin = { date: '2026-11-21', sha256: sha256(bytes) };

test('the clip is fetched from the release its date names, and only the bytes the pin names are taken', () => {
  const asked = [];
  const asset = (tag, name) => { asked.push([tag, name]); return bytes; };
  assert.equal(clipOf(pin, asset), bytes);
  assert.deepEqual(asked, [['osm-2026-11-21', ASSET]]);
  assert.throws(() => clipOf(pin, () => Buffer.from('another clip')), /is not the clip config\/osm\.json names/);
  assert.throws(() => clipOf({ ...pin, sha256: sha256(Buffer.from('another clip')) }, asset), /expected/);
});

test('a pin names a date and a whole SHA-256', () => {
  assert.deepEqual(pinOf({ description: 'x', ...pin }), pin);
  assert.throws(() => pinOf({ sha256: pin.sha256 }), /no date/);
  assert.throws(() => pinOf({ ...pin, date: '261121' }), /no date/);
  assert.throws(() => pinOf({ ...pin, sha256: pin.sha256.slice(0, 12) }), /no SHA-256/);
  assert.throws(() => pinOf({ ...pin, sha256: pin.sha256.toUpperCase() }), /no SHA-256/);
  if (existsSync(PIN)) assert.match(clipTag(pinOf(JSON.parse(readFileSync(PIN, 'utf8')))), /^osm-\d{4}-\d{2}-\d{2}$/);
});

test('a run that makes a clip publishes the clip and builds no map data', () => {
  const workflow = readFileSync('.github/workflows/map-data.yml', 'utf8');
  const at = workflow.indexOf('\n  clip:\n');
  const [build, clip] = [workflow.slice(0, at), workflow.slice(at)];
  assert.match(build, /\n  build:\n    if: \$\{\{ !inputs\.clip \}\}\n/);
  assert.match(build, /\n  publish:\n    needs: build\n/);
  assert.match(clip, /^\n  clip:\n    if: \$\{\{ inputs\.clip \}\}\n/);
  assert.doesNotMatch(clip, /gh release|dev-assets\.tar|build-basemap|build-quiz|build-map-data/);
  assert.doesNotMatch(build, /clip\.mjs/);
  const order = ['scripts/clip.mjs --day', 'scripts/moved.mjs', 'scripts/clip.mjs --keep --publish', 'scripts/fetch-clip.mjs'].map((step) => clip.indexOf(step));
  assert.ok(order.every((n, i) => n > (order[i - 1] ?? 0)), order.join(' '));
  assert.doesNotMatch(clip, /run:.*\$\{\{ inputs/);
});

test('what a clip moves is built by the steps that build the map data', () => {
  const script = readFileSync('scripts/moved.mjs', 'utf8');
  for (const step of PIPELINE.filter((p) => p !== 'scripts/build-basemap.mjs')) assert.ok(script.includes(`'${step}'`), step);
  assert.match(script, /The basemap archive is not built here/);
  for (const file of Object.keys(READ)) assert.match(readFileSync('scripts/fetch-dev-assets.mjs', 'utf8'), new RegExp(`'${file}'`));
});

test('what moved is said by name', () => {
  const streets = (list) => JSON.stringify(list.map(([name, x]) => ({ name, point: [x, 55.6], rank: 5 })));
  const before = streets([['Storgatan', 13], ['Storgatan', 13.1], ['Lillgatan', 13.2], ['Bakgatan', 13.3]]);
  const file = 'data/cache/streets.json';
  assert.deepEqual(report(file, before, before), ['- `data/cache/streets.json`: the same, byte for byte']);
  assert.deepEqual(report(file, before, streets([['Storgatan', 13], ['Storgatan', 13.15], ['Lillgatan', 13.2], ['Nygatan', 13.4]])), [
    '- `data/cache/streets.json`: differs, of 4 before',
    '  - 1 added: Nygatan',
    '  - 1 gone: Bakgatan',
    '  - 1 changed: Storgatan (2)',
  ]);
  assert.deepEqual(report(file, before, ` ${before}`).at(-1), '  - the same entries, written differently');
  const shapes = (point, street) => ({ shapes: { 'place:Kaféet': { type: 'Point', coordinates: point } }, streets: street ? { 'place:Kaféet': street } : {} });
  const read = READ['data/cache/shapes.json'];
  assert.deepEqual(moved(read(shapes([13, 55.6], 'Storgatan')), read(shapes([13, 55.6], 'Lillgatan'))).changed, ['place:Kaféet']);
  assert.deepEqual(moved(read(shapes([13, 55.6])), read(shapes([13, 55.6]))), { added: [], gone: [], changed: [] });
  const districts = (ring) => ({ features: [{ properties: { name: 'Hyllie' }, geometry: { type: 'Polygon', coordinates: [ring] } }] });
  const area = READ['build/data/districts.geojson'];
  assert.deepEqual(moved(area(districts([[13, 55], [13.1, 55], [13, 55.1], [13, 55]])), area(districts([[13, 55], [13.2, 55], [13, 55.1], [13, 55]]))).changed, ['Hyllie']);
});
