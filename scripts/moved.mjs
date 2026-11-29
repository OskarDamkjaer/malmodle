import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLIP } from './lib/clip.mts';
import { READ, report } from './lib/moved.mts';

const [districts, streets, shapes] = Object.keys(READ);
const dir = mkdtempSync(join(tmpdir(), 'moved-'));
const built = { [districts]: join(dir, 'districts.geojson'), [streets]: join(dir, 'streets.json'), [shapes]: join(dir, 'shapes.json') };
const node = (...a) => execFileSync(process.execPath, a, { stdio: ['ignore', 'ignore', 'inherit'] });

node('scripts/build-districts.mjs', '--pbf', CLIP, '--out', dir);
node('scripts/build-streets.mjs', '--pbf', CLIP, '--districts', built[districts], '--out', built[streets]);
node('scripts/build-shapes.mjs', '--pbf', CLIP, '--out', built[shapes]);

const stamp = 'data/cache/dev-assets.tag';
console.log(`What ${CLIP} builds, against the map data here (${readFileSync(stamp, 'utf8').trim()}):\n`);
for (const file of Object.keys(READ)) {
  console.log(report(file, readFileSync(file, 'utf8'), readFileSync(built[file], 'utf8')).join('\n'));
}
console.log('\nThe basemap archive is not built here. The lines of the streets are read from its tiles, so only a whole build says whether they moved.');
