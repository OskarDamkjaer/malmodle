import { arg, readJson } from './lib/args.mts';
import { basemap } from './lib/map/basemap.mts';

try {
  basemap(readJson('config/bbox.json'), arg('--out', 'data/cache/malmo.pmtiles'));
} catch (err) {
  console.error(`FATAL: ${err.message}`);
  process.exit(1);
}
