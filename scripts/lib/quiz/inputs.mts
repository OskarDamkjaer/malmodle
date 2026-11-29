import { readJson } from '../args.mts';
import type { Inputs } from '../../../types/data.ts';

export type Fail = (problem: string) => void;

export function readInputs(files: { places: string, core: string, pending: string, days: string, played: string }): Inputs {
  return {
    districts: readJson('build/data/districts.geojson'),
    places: readJson(files.places),
    bridges: readJson('learn/bridges.json'),
    streets: readJson('learn/streets.json'),
    about: readJson('learn/about.json'),
    streetIndex: readJson('data/cache/streets.json'),
    core: readJson(files.core),
    pending: readJson(files.pending),
    sources: readJson('learn/sources.json'),
    shapes: readJson('data/cache/shapes.json'),
    longlist: readJson('places/longlist.json'),
    bbox: readJson('config/bbox.json'),
    regions: readJson('learn/regions.json'),
    days: readJson(files.days),
    played: readJson(files.played),
  };
}
