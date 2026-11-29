import { writeFileSync } from 'node:fs';
import { distanceTo } from '../../../app/geo.mts';
import { TMP, exported, osmium } from './osmium.mts';
import type { Raw } from './osmium.mts';
import type { Geometry, Position } from '../../../types/game.ts';
import type { Docs, Places, Shape } from '../../../types/data.ts';

type Place = { name: string, kind: 'bridge' | 'place', ids: string[], point: Position | null };
type Found = { shapes: Record<string, Shape>, streets: Record<string, string>, missing: string[] };

const NEAR_M = 250;

export function placesOf(bridges: Docs['bridges'], places: Places): Place[] {
  return [
    ...bridges.bridges
      .filter((b) => b.osm?.length && b.lat != null)
      .map((b): Place => ({ name: b.name, kind: 'bridge', ids: b.osm!, point: [b.lon, b.lat] })),
    ...places.places
      .filter((p) => p.osm!.length)
      .map((p): Place => ({ name: p.name, kind: 'place', ids: p.osm!, point: p.lat != null ? [p.lon!, p.lat] : null })),
  ];
}

const short = (id: string): string => { const [type, n] = id.split('/'); return `${type[0]}${n}`; };

function shapeOf(place: Place, byId: Map<string, Geometry[]>): Shape | null {
  const found = place.ids.flatMap((id) => byId.get(id) ?? []);
  const polygons = found.flatMap((g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []));
  if (polygons.length) {
    const near = place.point ? polygons.filter((p) => distanceTo({ type: 'Polygon', coordinates: p }, place.point!) <= NEAR_M) : polygons;
    return near.length ? { type: 'MultiPolygon', coordinates: near } : null;
  }
  const lines = found.flatMap((g) => (g.type === 'LineString' ? [g.coordinates] : []));
  if (lines.length) return { type: 'MultiLineString', coordinates: lines };
  const points = found.filter((g) => g.type === 'Point');
  return points.length ? points[0] : null;
}

export function found(places: Place[], raw: Raw[]): Found {
  const byId = new Map<string, Geometry[]>();
  const streetOf = new Map<string, string>();
  for (const f of raw) {
    const tags = f.properties!;
    const id = `${tags['@type']}/${tags['@id']}`;
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id)!.push(f.geometry!);
    if (tags['addr:street'] && !streetOf.has(id)) streetOf.set(id, tags['addr:street']);
  }

  const shapes: Found['shapes'] = {};
  const streets: Found['streets'] = {};
  const missing: string[] = [];
  for (const place of places) {
    const shape = shapeOf(place, byId);
    if (shape) shapes[`${place.kind}:${place.name}`] = shape;
    else missing.push(place.name);
    const street = place.ids.map((id) => streetOf.get(id)).find(Boolean);
    if (street) streets[`${place.kind}:${place.name}`] = street;
  }
  return { shapes, streets, missing };
}

export function shapesOf(pbf: string, places: Place[]): Found {
  writeFileSync(`${TMP}/shapes-ids.txt`, `${[...new Set(places.flatMap((p) => p.ids.map(short)))].join('\n')}\n`);
  osmium('getid', '-r', pbf, '-i', `${TMP}/shapes-ids.txt`, '-o', `${TMP}/shapes.osm.pbf`);
  return found(places, exported('shapes', '-a', 'type,id'));
}
