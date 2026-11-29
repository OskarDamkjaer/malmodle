import { contains, metersBetween } from '../../../app/geo.mjs';
import { PLACE_LABEL, placesOf } from './places.mts';
import { roundCoords } from './shapes.mts';
import type { Decoy, Item } from '../../../types/game.ts';
import type { Bounds, Candidate, Inputs } from '../../../types/data.ts';
import type { Game } from './assemble.mts';

type Live = { it: Item, osm: string[] };
type World = { items: Item[], named: string[], longlist: Inputs['longlist'], bbox: Bounds };

const DECOY_KINDS: Record<string, string[] | ((kind: string) => boolean)> = {
  kyrka: ['christian'],
  scen: ['theatre', 'cinema', 'arts_centre', 'music_venue', 'events_venue', 'nightclub'],
  krog: ['restaurant', 'pub', 'bar'],
  kafe: ['cafe', 'ice_cream', 'confectionery', 'pastry', 'cafe;bar'],
  byggnad: (kind) => kind !== 'church',
};
const DECOY_SKIP = new Set([
  'Friskis & Svettis', 'Nudism beach', 'Ribersborgs hundbadplats', 'itrim', 'Improv!', 'Rusta', 'ÖoB', 'Tintin',
]);
const DECOY_SAME_M = 50;
const DECOY_PER_PLACE = 10;

const fits = (category: string, kind: string): boolean => {
  const rule = DECOY_KINDS[category];
  return !rule || (typeof rule === 'function' ? rule(kind) : rule.includes(kind));
};
const several = (it: Item): boolean => it.geometry.type === 'MultiPoint';
const osmIds = (p: Candidate): string[] => p.osm?.split(',') ?? [];

function poolAt(live: Live[], { items, named, longlist, bbox }: World): Decoy[] {
  const { west, south, east, north } = bbox;
  const playing = new Set(live.map(({ it }) => it.name));
  const waiting = new Set(items.filter((it) => it.kind === 'landmark' && !playing.has(it.name)).map((it) => it.name));
  const taken = new Set([...playing, ...named].map((name) => name.toLowerCase()));
  const tied = new Set(live.flatMap((p) => p.osm));
  const pool: Decoy[] = [];
  for (const [category, { places }] of Object.entries(longlist.categories)) {
    if (!PLACE_LABEL[category]) continue;
    for (const p of places) {
      if (p.lat == null || (p.inGame && !waiting.has(p.inGame)) || DECOY_SKIP.has(p.name) || taken.has(p.name.toLowerCase()) || !fits(category, p.kind)) continue;
      if (p.lon! < west || p.lon! > east || p.lat < south || p.lat > north) continue;
      if (osmIds(p).some((id) => tied.has(id))) continue;
      const point = roundCoords([p.lon!, p.lat]);
      if (live.some(({ it }) => !several(it) && it.category === category && metersBetween(it.point, point) < DECOY_SAME_M)) continue;
      taken.add(p.name.toLowerCase());
      pool.push({ name: p.name, category, point });
    }
  }
  return pool;
}

export function decoysFor({ items, core, named }: Game, docs: Inputs, everything: boolean): Decoy[] {
  const placeByName = new Map(placesOf(docs.places, docs.pending).map((p) => [p.name, p]));
  const live = items.filter((it) => it.kind === 'landmark' && (everything || core.has(it.name))).map((it) => ({ it, osm: placeByName.get(it.name)!.osm ?? [] }));
  const pool = poolAt(live, { items, named, longlist: docs.longlist, bbox: docs.bbox.bbox });
  const picked = new Set<Decoy>();
  for (const { it } of live.filter((p) => !several(p.it))) {
    pool
      .filter((d) => d.category === it.category && !contains(it.geometry, d.point))
      .sort((a, b) => metersBetween(a.point, it.point) - metersBetween(b.point, it.point))
      .slice(0, DECOY_PER_PLACE)
      .forEach((d) => picked.add(d));
  }
  return [...picked].sort((a, b) => (a.name < b.name ? -1 : 1));
}
