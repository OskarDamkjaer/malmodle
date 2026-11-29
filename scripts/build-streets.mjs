import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { arg, readJson } from './lib/args.mts';
import { streetsOf } from './lib/map/streets.mts';

const districtsFile = arg('--districts', 'build/data/districts.geojson');
const outFile = arg('--out', 'data/cache/streets.json');

const districts = readJson(districtsFile);
if (!districts.features.length) throw new Error(`no delområden in ${districtsFile}`);
const { streets, named, outside } = streetsOf(arg('--pbf', 'data/cache/malmo.osm.pbf'), districts.features);

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(streets));

const uniqueNames = new Set(streets.map((s) => s.name)).size;
const split = streets.length - uniqueNames;
const kb = (statSync(outFile).size / 1024).toFixed(0);
console.log(`\n-> ${outFile}`);
console.log(`   named highway ways:      ${named}`);
console.log(`   dropped (outside Malmö): ${outside}`);
console.log(`   unique names:            ${uniqueNames}`);
console.log(`   entries (name×cluster):  ${streets.length}  (+${split} from same-name splits)`);
console.log(`   ${kb} KB`);
