import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { arg } from './lib/args.mts';
import { districtsOf } from './lib/map/districts.mts';

const outDir = arg('--out', 'build/data');
const file = `${outDir}/districts.geojson`;
mkdirSync(outDir, { recursive: true });

const districts = districtsOf(arg('--pbf', 'data/cache/malmo.osm.pbf'));
writeFileSync(file, JSON.stringify(districts));

const kb = (statSync(file).size / 1024).toFixed(0);
console.log(`-> ${file}   ${districts.features.length} delområden, ${kb} KB`);
