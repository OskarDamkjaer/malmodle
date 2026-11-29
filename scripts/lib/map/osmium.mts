import { execFileSync } from 'node:child_process';
import { readJson } from '../args.mts';
import type { Geometry } from '../../../types/game.ts';

export type Raw = { properties?: Record<string, string>, geometry?: Geometry };

export const TMP = 'data/cache';

export function osmium(...args: string[]): void {
  execFileSync('osmium', [...args, '--overwrite'], { stdio: 'inherit' });
}

export function exported(name: string, ...options: string[]): Raw[] {
  osmium('export', `${TMP}/${name}.osm.pbf`, '-o', `${TMP}/${name}-raw.geojson`, '-f', 'geojson', ...options);
  return readJson(`${TMP}/${name}-raw.geojson`).features;
}
