import { TMP, exported, osmium } from './osmium.mts';
import type { Raw } from './osmium.mts';
import type { Geometry } from '../../../types/game.ts';

type Feature = { type: 'Feature', geometry: Geometry, properties: { name: string } };

export function delomraden(raw: Raw[]): Feature[] {
  const features: Feature[] = [];
  for (const f of raw) {
    const p = f.properties ?? {};
    if (p.boundary !== 'administrative') continue;
    if (p.admin_level !== '10') continue;
    if (!p.name || !f.geometry || !/Polygon/.test(f.geometry.type)) continue;
    features.push({
      type: 'Feature',
      geometry: f.geometry,
      properties: {
        name: p.name,
      },
    });
  }
  return features;
}

export function districtsOf(pbf: string): { type: 'FeatureCollection', features: Feature[] } {
  osmium('tags-filter', pbf, 'r/admin_level=10', '-o', `${TMP}/districts.osm.pbf`);
  return { type: 'FeatureCollection', features: delomraden(exported('districts', '--geometry-types=polygon')) };
}
