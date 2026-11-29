import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { CLIP } from '../clip.mts';
import type { Bounds } from '../../../types/data.ts';

type Extent = { bbox: Bounds, minzoom: number, maxzoom: number };

const PLANETILER_VERSION = 'v0.10.2';
const JAR = 'tools/planetiler.jar';
const HOMEBREW_JAVA = '/opt/homebrew/opt/openjdk@21/bin';
const DROPPED = 'poi,housenumber,mountain_peak,aeroway';

const run = (cmd: string, ...args: string[]): void => { execFileSync(cmd, args, { stdio: 'inherit' }); };

export function tiling({ bbox, minzoom, maxzoom }: Extent, out: string): string[] {
  return [
    '-Xmx4g', '-jar', JAR,
    `--osm-path=${CLIP}`,
    `--bounds=${bbox.west},${bbox.south},${bbox.east},${bbox.north}`,
    `--minzoom=${minzoom}`, `--maxzoom=${maxzoom}`, '--download', '--force',
    `--exclude-layers=${DROPPED}`,
    `--output=${out}`,
  ];
}

function java(): string {
  const found = existsSync(`${HOMEBREW_JAVA}/java`) ? `${HOMEBREW_JAVA}/java` : 'java';
  try {
    execFileSync(found, ['-version'], { stdio: 'ignore' });
  } catch {
    throw new Error('java not found (need 21+)');
  }
  return found;
}

function planetiler(): void {
  if (existsSync(JAR)) return;
  console.log(`downloading planetiler.jar ${PLANETILER_VERSION} ...`);
  mkdirSync(dirname(JAR), { recursive: true });
  run('curl', '-fSL', '-o', `${JAR}.tmp`, `https://github.com/onthegomap/planetiler/releases/download/${PLANETILER_VERSION}/planetiler.jar`);
  renameSync(`${JAR}.tmp`, JAR);
}

export function basemap(extent: Extent, out: string): void {
  const { west, south, east, north } = extent.bbox;
  console.log(`bbox: W${west} S${south} E${east} N${north}`);
  const jvm = java();
  planetiler();
  run(process.execPath, 'scripts/fetch-clip.mjs');
  console.log(`tiling z${extent.minzoom}-${extent.maxzoom} ...`);
  const tmp = out.replace(/\.pmtiles$/, '.tmp.pmtiles');
  run(jvm, ...tiling(extent, tmp));
  renameSync(tmp, out);
  console.log(`OK: ${out} (${(statSync(out).size / 1024 / 1024).toFixed(1)} MB)`);
}
