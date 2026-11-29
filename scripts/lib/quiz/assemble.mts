import { neighbourhood } from '../adjacency.mjs';
import { areaItems, districtsByName, regionsOf } from './areas.mts';
import { bridgeItems } from './bridges.mts';
import { checkPending, checkWhere, coreNames, madeDays, playedDays } from './checks.mts';
import { placeItems } from './places.mts';
import { onShape, roundCoords } from './shapes.mts';
import { streetItems, streetPieces } from './streets.mts';
import { streetviews } from './streetview.mts';
import type { Item, Made, Played } from '../../../types/game.ts';
import type { Inputs, Sources } from '../../../types/data.ts';
import type { Fail } from './inputs.mts';

type Options = { archive: string, everything: boolean };
type Link = (it: Item, name: string) => void;
export type Game = { items: Item[], core: Set<string>, made: Made, played: Played, named: string[] };

const PRECEDENCE = ['landmark', 'area', 'bridge', 'street'];

function mergedByName(found: Item[]): Map<string, Item> {
  const byName = new Map<string, Item>();
  for (const it of found) {
    const prev = byName.get(it.name);
    if (!prev) { byName.set(it.name, it); continue; }
    const [keep, drop] = PRECEDENCE.indexOf(it.kind) < PRECEDENCE.indexOf(prev.kind) ? [it, prev] : [prev, it];
    if (!keep.about && drop.about) { keep.about = drop.about; keep.source = drop.source; }
    byName.set(keep.name, keep);
  }
  return byName;
}

function linker(sourcesDoc: Sources, byName: Map<string, Item>, fail: Fail): Link {
  const sources = sourcesDoc.sources ?? {};
  const unlinked = new Set(sourcesDoc.unlinked ?? []);
  for (const name of unlinked) if (!byName.has(name)) fail(`sources.json: ${name} is unlinked but is not in the data`);
  return (it, name) => {
    if (unlinked.has(name)) it.source = null;
    else if (!it.source && sources[name]) it.source = sources[name];
  };
}

function found(docs: Inputs, { archive, everything }: Options, fail: Fail) {
  const districtByName = districtsByName(docs.districts);
  const areas = areaItems(docs.districts, docs.about);
  const regions = regionsOf(docs.regions, districtByName, fail);
  const landmarks = placeItems(docs.places, docs.pending, { shapes: docs.shapes.shapes, districtByName, regions, everything, fail });
  const bridges = bridgeItems(docs.bridges, docs.shapes.shapes, fail);
  const pieces = streetPieces(archive);
  const streets = streetItems(docs.streets, docs.streetIndex, pieces, fail);
  return { areas, landmarks, bridges, streets, pieces };
}

export function assemble(docs: Inputs, options: Options, fail: Fail): Game {
  const { areas, landmarks, bridges, streets, pieces } = found(docs, options, fail);
  const byName = mergedByName([...areas, ...landmarks, ...bridges, ...streets]);
  const items = [...byName.values()];
  const link = linker(docs.sources, byName, fail);
  for (const it of items) link(it, it.name);
  const core = coreNames(docs.core, byName, fail);
  checkPending(docs.pending, docs.places, byName, core, fail);
  const made = madeDays(docs.days, core, fail);
  const played = playedDays(docs.played, made, fail);
  checkWhere(items, fail);
  for (const it of items) if (it.point && it.geometry) it.point = onShape(it.geometry, it.point);
  const streetview = streetviews(options.archive, pieces, docs.shapes.streets);
  for (const it of items) if (it.point && it.geometry) it.streetview = roundCoords(streetview(it) ?? it.point);
  return { items, core, made, played, named: [...areas, ...bridges, ...streets].map((it) => it.name) };
}

export function chosenFrom({ items, core }: Game, everything: boolean): Item[] {
  const chosen = everything ? items : items.filter((it) => core.has(it.name));
  const kept = new Set(chosen.map((it) => it.name));
  const around = neighbourhood(items.filter((it) => it.kind === 'area'), kept);
  for (const it of chosen) if (around.has(it.name)) Object.assign(it, around.get(it.name));
  return chosen;
}
