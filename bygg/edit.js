import { SET_SIZE } from '/daily.mts';
import { assemble } from '/bygg/handmade.mts';
import { el } from '/dom.mts';
import { core, decoys, find, items } from '/bygg/atlas.js';
import { render } from '/bygg/builder.js';
import { frame, marksFor, renderDay, renderSelection } from '/bygg/day.js';
import { peek } from '/bygg/layers.js';
import { renderQuestions } from '/bygg/list.js';
import { askPreview, stopPreview } from '/bygg/preview.js';
import { renderSearch } from '/bygg/search.js';
import { b, future, past, save, snapshot } from '/bygg/state.js';

export function change(fn) {
  if (b.previewing) stopPreview();
  past.push(snapshot());
  if (past.length > 200) past.shift();
  future.length = 0;
  fn();
  save();
  render();
}

function restoreFrom(from, to) {
  if (!from.length) return;
  if (b.previewing) stopPreview();
  to.push(snapshot());
  ({ slots: b.slots, notes: b.notes, selected: b.selected } = JSON.parse(from.pop()));
  save();
  render();
  scrollToSelected();
}

export const undo = () => restoreFrom(past, future);
export const redo = () => restoreFrom(future, past);

export function pick(name, at = null) {
  if (!core.has(name) && !find({ target: name, at })) return;
  if (!b.swapping && b.slots.length >= SET_SIZE) return;
  const where = at ? { at } : {};
  const into = b.swapping ? b.selected : -1;
  b.swapping = false;
  el('search').value = '';
  b.active = -1;
  peek(null);
  if (into >= 0) {
    change(() => {
      const keep = assemble([{ ...b.slots[into], target: name, ...where }], items, decoys, find)[0].types.find((t) => t.type === b.slots[into].type)?.ok;
      b.slots[into] = { target: name, type: keep ? b.slots[into].type : 'point', seed: 1, ...where };
    });
  } else {
    change(() => {
      b.slots.push({ target: name, type: 'point', seed: 1, ...where });
      b.selected = b.slots.length - 1;
    });
  }
  scrollToSelected();
  frame(marksFor(b.entries[b.selected]));
}

export function add(name, at) {
  b.swapping = false;
  pick(name, at);
}

export function swap(index, name, at) {
  b.selected = index;
  b.swapping = true;
  pick(name, at);
}

export function startSwap() {
  b.swapping = true;
  renderSearch();
  el('search').focus();
  el('adder').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

export function cancelSwap() {
  b.swapping = false;
  renderSearch();
}

export const setType = (i, type) => change(() => { b.slots[i] = { ...b.slots[i], type }; });
export const setSeed = (i, seed) => change(() => { b.slots[i] = { ...b.slots[i], seed }; });

export function remove(i) {
  change(() => {
    b.slots.splice(i, 1);
    if (b.selected > i) b.selected -= 1;
    else if (b.selected === i) b.selected = Math.min(i, b.slots.length - 1);
  });
}

export function shift(from, to) {
  if (from < 0 || to < 0 || from >= b.slots.length || to >= b.slots.length || from === to) return;
  const wasSelected = b.slots[b.selected];
  change(() => {
    const [moved] = b.slots.splice(from, 1);
    b.slots.splice(to, 0, moved);
    b.selected = b.slots.indexOf(wasSelected ?? moved);
  });
  scrollToSelected();
}

function scrollToSelected() {
  el('questions').children[b.selected]?.scrollIntoView({ block: 'nearest' });
}

export function select(i, { moveMap = true } = {}) {
  if (b.previewing) {
    if (i >= 0 && b.entries[i]) { b.previewing.index = i; askPreview(); }
    return;
  }
  b.selected = i >= 0 && i < b.entries.length ? i : -1;
  if (b.swapping && b.selected < 0) b.swapping = false;
  renderQuestions();
  renderSearch();
  renderDay();
  renderSelection();
  scrollToSelected();
  if (moveMap && b.selected >= 0) frame(marksFor(b.entries[b.selected]));
}
