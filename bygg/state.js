import { DRAFT_KEY, VIEW_KEY, readJson, writeJson } from '/storage.mts';
import { pack, unpack } from '/bygg/handmade.mts';
import { catOrder, sameAt } from '/bygg/atlas.js';

const DEFAULT_VIEW = {
  tiers: { core: true, out: true, long: false },
  kinds: { area: true, street: true, bridge: true, landmark: true },
  cats: Object.fromEntries(catOrder.map((c) => [c, true])),
  catsOpen: false,
};

function loadView() {
  try {
    const saved = readJson(VIEW_KEY);
    if (!saved) return DEFAULT_VIEW;
    const kept = (group) => Object.fromEntries(Object.entries(DEFAULT_VIEW[group]).map(([k, v]) => [k, typeof saved[group]?.[k] === 'boolean' ? saved[group][k] : v]));
    return { tiers: kept('tiers'), kinds: kept('kinds'), cats: kept('cats'), catsOpen: saved.catsOpen === true };
  } catch {
    return DEFAULT_VIEW;
  }
}

export const b = {
  view: loadView(),
  slots: [],
  notes: [],
  credit: '',
  dayTitle: '',
  remark: '',
  outcome: null,
  entries: [],
  flagged: [],
  aboutOpen: false,
  selected: -1,
  swapping: false,
  searchKind: 'all',
  active: -1,
  found: [],
  previewing: null,
  dragFrom: -1,
};
export const past = [];
export const future = [];

export const usedAt = (name, at = null) => b.slots.findIndex((s) => s.target === name && sameAt(s.at, at)) + 1;

export const snapshot = () => JSON.stringify({ slots: b.slots, notes: b.notes, selected: b.selected });

export function save() {
  const sent = b.outcome?.state === 'sent' ? b.outcome.draft : undefined;
  try { writeJson(DRAFT_KEY, { day: pack({ slots: b.slots, notes: b.notes }), credit: b.credit, title: b.dayTitle, remark: b.remark, sent }); } catch {}
  history.replaceState(null, '', b.slots.length || b.notes.length ? `#dag=${pack({ slots: b.slots, notes: b.notes })}` : location.pathname);
}

export function restore() {
  const saved = readJson(DRAFT_KEY);
  b.credit = typeof saved?.credit === 'string' ? saved.credit : '';
  b.dayTitle = typeof saved?.title === 'string' ? saved.title : '';
  b.remark = typeof saved?.remark === 'string' ? saved.remark : '';
  b.outcome = typeof saved?.sent === 'string' ? { draft: saved.sent, state: 'sent' } : null;
  const code = new URLSearchParams(location.hash.slice(1)).get('dag');
  return (code && unpack(code)) || (typeof saved?.day === 'string' && unpack(saved.day)) || { slots: [], notes: [] };
}
