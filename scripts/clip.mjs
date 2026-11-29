import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { arg, args, readJson } from './lib/args.mts';
import { ASSET, CLIP, PIN, clipTag, sha256 } from './lib/clip.mts';
import { asset, published, repository } from './lib/github.mts';

const GEOFABRIK = 'https://download.geofabrik.de/europe';
const day = arg('--day', 'latest');
const from = arg('--from', `data/cache/sweden-${day}.osm.pbf`);
const run = (cmd, ...a) => execFileSync(cmd, a, { stdio: 'inherit' });

function clip() {
  if (!/^(latest|\d{6})$/.test(day)) throw new Error(`--day is six digits, as 261127, not ${day}`);
  mkdirSync(dirname(CLIP), { recursive: true });
  if (existsSync(from)) {
    console.log(`clip: using ${from}`);
  } else {
    console.log(`clip: downloading the Sweden extract, ${day} …`);
    run('curl', '-fSL', '--retry', '3', '-o', `${from}.tmp`, `${GEOFABRIK}/sweden-${day}.osm.pbf`);
    renameSync(`${from}.tmp`, from);
  }
  const { west, south, east, north } = readJson('config/bbox.json').bbox;
  run('osmium', 'extract', '-b', `${west},${south},${east},${north}`, from, '-o', CLIP, '--overwrite');
}

function pinned() {
  const newest = execFileSync('osmium', ['fileinfo', '-e', '-g', 'data.timestamp.last', CLIP], { encoding: 'utf8' }).trim();
  const pin = { date: newest.slice(0, 10), sha256: sha256(readFileSync(CLIP)) };
  const description = 'The clip of OpenStreetMap the map data is built from: the release it is kept in, named after the day of its newest edit, and its SHA-256.';
  writeFileSync(PIN, `${JSON.stringify({ description, ...pin }, null, 2)}\n`);
  console.log(`clip: ${PIN} names ${clipTag(pin)}, ${pin.sha256}`);
  return pin;
}

function publish(pin) {
  const repo = repository();
  const tag = clipTag(pin);
  if (published(repo, tag)) {
    const there = asset(repo, tag, `${ASSET}.sha256`).toString().trim();
    if (there !== pin.sha256) throw new Error(`${tag} is published as another clip, ${there}`);
    console.log(`clip: ${tag} is published already`);
    return;
  }
  writeFileSync(`${CLIP}.sha256`, `${pin.sha256}\n`);
  run('gh', 'release', 'create', tag, CLIP, `${CLIP}.sha256`, '--repo', repo, '--prerelease', '--title', tag,
    '--notes', `OpenStreetMap clipped to config/bbox.json, as of ${pin.date}. © OpenStreetMap contributors, ODbL.`);
  console.log(`clip: ${tag} published`);
}

try {
  if (!args.includes('--keep')) clip();
  const pin = pinned();
  if (args.includes('--publish')) publish(pin);
} catch (err) {
  console.error(`clip: ${err.message}`);
  process.exit(1);
}
