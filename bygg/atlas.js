import { lasting, settled } from '/daily.mts';
import { metersBetween } from '/geo.mjs';
import { KIND_ONE } from '/bygg/names.js';

const SAME_PLACE = 50;

const load = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const [quiz, all, longlist, style] = await Promise.all([
  load('/data/quiz.json'), load('/bygg/data/all.json'), load('/bygg/data/longlist.json'), load('/style.json'),
]);

export { all, style };

const inCore = new Set(quiz.items.map((it) => it.name));
const listed = settled([...quiz.items, ...(all?.items ?? []).filter((it) => !inCore.has(it.name))]);
export const items = listed.filter((it) => inCore.has(it.name));
export const decoys = lasting(quiz.decoys ?? []);
export const core = new globalThis.Map(items.map((it) => [it.name, it]));
const others = listed.filter((it) => !inCore.has(it.name));
const tied = new Set((all?.items ?? []).flatMap((it) => it.osm ?? []));
export const known = new globalThis.Map([...others.map((it) => [it.name, { it, tier: 'out' }]), ...items.map((it) => [it.name, { it, tier: 'core' }])]);
export const decoyItems = new globalThis.Map(decoys.map((d) => [d.name, { ...d, kind: 'landmark', geometry: { type: 'Point', coordinates: d.point } }]));

export const CATS = {};
export const pool = decoys.map((d) => ({ name: d.name, cat: d.category, point: d.point, tier: 'out', decoy: 1 }));
const curated = new Set([...known.keys()].map((n) => n.toLowerCase()));
const placed = new globalThis.Map();
for (const d of pool) placed.set(d.name.toLowerCase(), [...(placed.get(d.name.toLowerCase()) ?? []), d.point]);
for (const [cat, { label, places }] of Object.entries(longlist?.categories ?? {})) {
  CATS[cat] = label;
  for (const p of places) {
    const name = p.name.toLowerCase();
    const point = [p.lon, p.lat];
    if (p.inGame || p.lat == null || curated.has(name) || (p.osm ?? '').split(',').some((id) => tied.has(id))) continue;
    if ((placed.get(name) ?? []).some((at) => metersBetween(at, point) < SAME_PLACE)) continue;
    placed.set(name, [...(placed.get(name) ?? []), point]);
    pool.push({ name: p.name, cat, point, tier: 'long', decoy: 0 });
  }
}
for (const { it } of known.values()) if (it.kind === 'landmark') CATS[it.category] = it.label;
const poolItems = pool.map((p) => ({
  name: p.name, kind: 'landmark', category: p.cat, label: CATS[p.cat], point: p.point,
  geometry: { type: 'Point', coordinates: p.point }, tier: p.tier, decoy: p.decoy, pool: true,
}));
export const sameAt = (a, b) => (!a && !b) || Boolean(a && b && metersBetween(a, b) < 1);
export const sameRef = (a, b) => a.target === b.target && sameAt(a.at, b.at);

export function find({ target, at }) {
  if (at) return poolItems.find((p) => p.name === target && sameAt(p.point, at)) ?? null;
  return known.get(target)?.it ?? poolItems.find((p) => p.name === target) ?? null;
}

const coreCount = (test) => items.filter(test).length;
export const catOrder = Object.keys(CATS).sort((a, b) => coreCount((it) => it.category === b) - coreCount((it) => it.category === a) || CATS[a].localeCompare(CATS[b], 'sv'));
export const things = [
  ...[...known.values()].map(({ it, tier }) => ({ tier, kind: it.kind, cat: it.kind === 'landmark' ? it.category : null })),
  ...pool.map((p) => ({ tier: p.tier, kind: 'landmark', cat: p.cat })),
];

export const fold = (text) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export const labelOf = (it) => it.label ?? KIND_ONE[it.kind];

export const everything = [...[...known.values()].map(({ it, tier }) => ({ it, tier })), ...poolItems.map((it) => ({ it, tier: it.tier }))];
