import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tiling } from '../scripts/lib/map/basemap.mts';
import { delomraden } from '../scripts/lib/map/districts.mts';
import { found } from '../scripts/lib/map/shapes.mts';
import { indexed } from '../scripts/lib/map/streets.mts';

const square = (x, y, r = 0.01) => [[[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r], [x - r, y - r]]];
const polygon = (x, y, r) => ({ type: 'Polygon', coordinates: square(x, y, r) });

test('the basemap is tiled from the pinned clip, over the bounding box and its zooms', () => {
  assert.deepEqual(tiling(JSON.parse(readFileSync('config/bbox.json', 'utf8')), 'out.pmtiles'), [
    '-Xmx4g', '-jar', 'tools/planetiler.jar',
    '--osm-path=data/cache/malmo.osm.pbf',
    '--bounds=12.8,55.49,13.16,55.66',
    '--minzoom=6', '--maxzoom=16', '--download', '--force',
    '--exclude-layers=poi,housenumber,mountain_peak,aeroway',
    '--output=out.pmtiles',
  ]);
});

test('a delområde is a named administrative area of level 10, with its name alone', () => {
  const area = { boundary: 'administrative', admin_level: '10', name: 'Hyllie', population: '7' };
  const raw = [
    { properties: area, geometry: polygon(13, 55.6) },
    { properties: { ...area, admin_level: '9' }, geometry: polygon(13, 55.6) },
    { properties: { ...area, boundary: 'historic' }, geometry: polygon(13, 55.6) },
    { properties: { ...area, name: undefined }, geometry: polygon(13, 55.6) },
    { properties: area, geometry: { type: 'LineString', coordinates: square(13, 55.6)[0] } },
    { geometry: polygon(13, 55.6) },
  ];
  assert.deepEqual(delomraden(raw), [{ type: 'Feature', geometry: polygon(13, 55.6), properties: { name: 'Hyllie' } }]);
});

test('a street is indexed once for each stretch of its name inside Malmö, by its longest class', () => {
  const districts = [{ properties: { name: 'Hyllie' }, geometry: polygon(13, 55.6, 0.05) }];
  const way = (name, highway, coordinates) => ({ properties: { name, highway }, geometry: { type: 'LineString', coordinates } });
  const { streets, named, outside } = indexed([
    way('Storgatan', 'residential', [[13, 55.6], [13.001, 55.6]]),
    way('Storgatan', 'primary', [[13.001, 55.6], [13.004, 55.6]]),
    way('Storgatan', 'residential', [[13.04, 55.63], [13.041, 55.63]]),
    way('Lillgatan', 'footway', [[13.01, 55.61], [13.011, 55.61]]),
    way('Lillgatan', 'platform', [[13.01, 55.61], [13.011, 55.61]]),
    way('Utanför', 'residential', [[14, 56], [14.001, 56]]),
    way(undefined, 'residential', [[13, 55.6], [13.001, 55.6]]),
    { properties: { name: 'Torget', highway: 'pedestrian' }, geometry: polygon(13, 55.6) },
  ], districts);
  assert.deepEqual([named, outside], [5, 1]);
  assert.deepEqual(streets.map((s) => [s.name, s.rank]), [['Storgatan', 2], ['Storgatan', 5], ['Lillgatan', 7]]);
  assert.deepEqual(streets[0].point, [13.001, 55.6]);
});

test('a place takes the outlines near its point, else its lines, else a point, and its street address', () => {
  const tagged = (type, id, geometry, more = {}) => ({ properties: { '@type': type, '@id': id, ...more }, geometry });
  const line = { type: 'LineString', coordinates: [[13, 55.6], [13.001, 55.6]] };
  const point = { type: 'Point', coordinates: [13.02, 55.6] };
  const raw = [
    tagged('way', '1', polygon(13, 55.6, 0.0005), { 'addr:street': 'Storgatan' }),
    tagged('way', '2', polygon(13.2, 55.6, 0.0005)),
    tagged('way', '3', line),
    tagged('node', '4', point, { 'addr:street': 'Lillgatan' }),
  ];
  const place = (name, ids, at = [13, 55.6]) => ({ name, kind: 'place', ids, point: at });
  const { shapes, streets, missing } = found([
    place('Parken', ['way/1', 'way/2']),
    place('Parken utan punkt', ['way/1', 'way/2'], null),
    place('Långt bort', ['way/2']),
    { ...place('Bron', ['way/3']), kind: 'bridge' },
    place('Kaféet', ['node/4', 'way/9']),
    place('Borta', ['way/9']),
  ], raw);
  assert.deepEqual(shapes['place:Parken'], { type: 'MultiPolygon', coordinates: [square(13, 55.6, 0.0005)] });
  assert.equal(shapes['place:Parken utan punkt'].coordinates.length, 2);
  assert.deepEqual(shapes['bridge:Bron'], { type: 'MultiLineString', coordinates: [line.coordinates] });
  assert.deepEqual(shapes['place:Kaféet'], point);
  assert.deepEqual(missing, ['Långt bort', 'Borta']);
  assert.deepEqual(streets, { 'place:Parken': 'Storgatan', 'place:Parken utan punkt': 'Storgatan', 'place:Kaféet': 'Lillgatan' });
});
