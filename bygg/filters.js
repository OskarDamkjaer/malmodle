import { VIEW_KEY, writeJson } from '/storage.mts';
import { el } from '/dom.mts';
import { CATS, catOrder, things } from '/bygg/atlas.js';
import { renderSelection } from '/bygg/day.js';
import { ATLAS, DAY_LAYERS, TOP_LAYERS, baseLabels, map, on, visible } from '/bygg/layers.js';
import { make } from '/bygg/make.js';
import { COLOR, INK, KINDS, POOL_COLOR, TIERS, TIER_TIPS } from '/bygg/names.js';
import { b } from '/bygg/state.js';

function counted(group, key) {
  const fits = (t) => (group === 'tiers' ? t.tier === key : b.view.tiers[t.tier])
    && (group === 'kinds' ? t.kind === key : b.view.kinds[t.kind])
    && (group === 'cats' ? t.cat === key : t.kind !== 'landmark' || b.view.cats[t.cat]);
  return things.filter(fits).length;
}

export function applyView() {
  const shown = ['all',
    ['in', ['get', 'tier'], ['literal', on(b.view.tiers)]],
    ['in', ['get', 'kind'], ['literal', on(b.view.kinds)]],
    ['any', ['!=', ['get', 'kind'], 'landmark'], ['in', ['get', 'cat'], ['literal', on(b.view.cats)]]],
  ];
  const playing = Boolean(b.previewing);
  for (const layer of ATLAS) {
    map.setFilter(layer.id, layer.base ? ['all', layer.base, shown] : shown);
    visible(layer.id, !playing);
  }
  el('osmlink').hidden = playing;
  for (const id of baseLabels) visible(id, false);
  for (const id of [...DAY_LAYERS, ...TOP_LAYERS].map((l) => l.id)) visible(id, !playing);
  fade();
  renderFilters();
  writeJson(VIEW_KEY, b.view);
}

export function fade() {
  const f = b.selected >= 0 && !b.previewing ? 0.45 : 1;
  for (const layer of ATLAS) {
    for (const [prop, value] of layer.fade) map.setPaintProperty(layer.id, prop, typeof value === 'number' ? value * f : ['*', f, value]);
  }
}

function setView(change) {
  change(b.view);
  applyView();
  renderSelection();
}

function chip({ key, text, pressed, onclick, swatch, count, tip }) {
  return make('button', { type: 'button', 'data-key': key, 'aria-pressed': String(pressed), 'data-tip': tip, onclick },
    swatch ? make('i', { className: swatch.className ?? '', style: swatch.color ? `--sw: ${swatch.color}` : null }) : null,
    text,
    count != null ? make('span', { className: 'count' }, String(count)) : null);
}

function toggle(group, key, alone) {
  setView((v) => {
    if (alone) for (const k of Object.keys(v[group])) v[group][k] = k === key;
    else v[group][key] = !v[group][key];
  });
}

function renderFilters() {
  const focused = document.activeElement?.closest?.('#filters') ? document.activeElement.dataset.key : null;
  const tierSwatch = { core: { color: INK }, out: { className: 'out' }, long: { className: 'dot', color: POOL_COLOR.long } };
  const hiddenCats = catOrder.filter((c) => !b.view.cats[c]).length;
  const rows = [
    make('div', { className: 'strip' },
      make('span', { className: 'lbl' }, 'Visa'),
      Object.entries(TIERS).map(([tier, text]) => chip({
        key: `tier-${tier}`, text, pressed: b.view.tiers[tier], swatch: tierSwatch[tier], count: counted('tiers', tier), tip: TIER_TIPS[tier],
        onclick: (e) => toggle('tiers', tier, e.altKey),
      }))),
    make('div', { className: 'strip' },
      make('span', { className: 'lbl' }, 'Slag'),
      Object.entries(KINDS).map(([kind, text]) => chip({
        key: `kind-${kind}`, text, pressed: b.view.kinds[kind], swatch: { color: COLOR[kind] }, count: counted('kinds', kind),
        onclick: (e) => toggle('kinds', kind, e.altKey),
      })),
      b.view.kinds.landmark ? [make('span', { className: 'sep' }), chip({
        key: 'cats', text: `Kategorier${hiddenCats ? ` · ${hiddenCats} dolda` : ''} ${b.view.catsOpen ? '▴' : '▾'}`, pressed: b.view.catsOpen,
        onclick: () => setView((v) => { v.catsOpen = !v.catsOpen; }),
      })] : null),
  ];
  if (b.view.kinds.landmark && b.view.catsOpen) {
    rows.push(make('div', { className: 'strip' },
      make('span', { className: 'lbl' }, 'Platser'),
      catOrder.map((cat) => chip({
        key: `cat-${cat}`, text: CATS[cat], pressed: b.view.cats[cat], count: counted('cats', cat),
        onclick: (e) => toggle('cats', cat, e.altKey),
      }))));
  }
  el('filters').replaceChildren(...rows);
  if (focused) el('filters').querySelector(`[data-key="${focused}"]`)?.focus();
}
