import { writeFileSync } from 'node:fs';
import { arg, readJson } from './lib/args.mts';
import { placesOf, shapesOf } from './lib/map/shapes.mts';

const outFile = arg('--out', 'data/cache/shapes.json');

const places = placesOf(readJson('learn/bridges.json'), readJson('places/places.json'));
const { shapes, streets, missing } = shapesOf(arg('--pbf', 'data/cache/malmo.osm.pbf'), places);

writeFileSync(outFile, JSON.stringify({ shapes, streets }));
const outlined = Object.values(shapes).filter((s) => s.type !== 'Point').length;
console.log(`build-shapes → ${outFile}: ${outlined} of ${places.length} places have a shape, ${Object.keys(streets).length} a street address`);
if (missing.length) console.log(`  not found: ${missing.join(', ')}`);
