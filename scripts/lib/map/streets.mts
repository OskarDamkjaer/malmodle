import { PolygonIndex, bboxOf, clusterByGap, lineLength, representativePoint, roundPoint } from '../geo.mts';
import { TMP, exported, osmium } from './osmium.mts';
import type { Raw } from './osmium.mts';
import type { Position } from '../../../types/game.ts';
import type { District, IndexedStreet } from '../../../types/data.ts';

type Way = { name: string, highway: string, coords: Position[] };
type Index = { streets: IndexedStreet[], named: number, outside: number };

const SKIP = new Set(['platform', 'construction', 'proposed', 'raceway']);

const RANK: Record<string, number> = {
  motorway: 1, trunk: 1, motorway_link: 1, trunk_link: 1,
  primary: 2, primary_link: 2,
  secondary: 3, secondary_link: 3,
  tertiary: 4, tertiary_link: 4,
  residential: 5, unclassified: 5, living_street: 5, pedestrian: 5,
  service: 6, busway: 6, road: 6,
  cycleway: 7, path: 7, footway: 7, track: 7, steps: 7,
};
const rankOf = (h: string): number => RANK[h] ?? 8;

const CLUSTER_GAP_M = 500;

function waysIn(raw: Raw[], districts: District[]): { kept: Way[], named: number, outside: number } {
  const index = new PolygonIndex(districts);
  const kept: Way[] = [];
  let named = 0, outside = 0;
  for (const f of raw) {
    const p = f.properties ?? {};
    if (!p.name || SKIP.has(p.highway)) continue;
    if (f.geometry?.type !== 'LineString' || f.geometry.coordinates.length < 2) continue;
    named++;
    const coords = f.geometry.coordinates;
    const district = index.find(coords[Math.floor(coords.length / 2)]);
    if (!district) { outside++; continue; }
    kept.push({
      name: p.name,
      highway: p.highway,
      coords,
    });
  }
  return { kept, named, outside };
}

export function indexed(raw: Raw[], districts: District[]): Index {
  const { kept, named, outside } = waysIn(raw, districts);

  const byName = new Map<string, Way[]>();
  for (const w of kept) {
    if (!byName.has(w.name)) byName.set(w.name, []);
    byName.get(w.name)!.push(w);
  }

  const streets: IndexedStreet[] = [];
  for (const [name, ways] of byName) {
    const boxes = ways.map((w) => bboxOf(w.coords));
    for (const idx of clusterByGap(boxes, CLUSTER_GAP_M)) {
      const group = idx.map((i) => ways[i]);
      const point = representativePoint(group.map((w) => w.coords));
      if (!point) continue;
      const byClass = new Map<string, number>();
      for (const w of group) {
        byClass.set(w.highway, (byClass.get(w.highway) ?? 0) + lineLength(w.coords));
      }
      const highway = [...byClass.entries()]
        .sort((a, b) => b[1] - a[1] || rankOf(a[0]) - rankOf(b[0]))[0][0];
      streets.push({
        name,
        point: roundPoint(point),
        rank: rankOf(highway),
      });
    }
  }
  streets.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'sv'));
  return { streets, named, outside };
}

export function streetsOf(pbf: string, districts: District[]): Index {
  osmium('tags-filter', pbf, 'w/highway', '-o', `${TMP}/streets.osm.pbf`);
  return indexed(exported('streets', '--geometry-types=linestring'), districts);
}
