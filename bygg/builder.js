import { GUIDE_KEY, readText, writeText } from '/storage.mts';
import { LIMITS, assemble, flags } from '/bygg/handmade.mts';
import { el } from '/dom.mts';
import { decoys, find, items } from '/bygg/atlas.js';
import { frame, marksFor, renderDay, renderSelection } from '/bygg/day.js';
import { cancelSwap, change, redo, remove, select, shift, undo } from '/bygg/edit.js';
import { applyView } from '/bygg/filters.js';
import { closePop } from '/bygg/hover.js';
import { map } from '/bygg/layers.js';
import { renderQuestions, renderTally, renderTypical } from '/bygg/list.js';
import { TYPE_TIPS } from '/bygg/names.js';
import { renderNotes } from '/bygg/notes.js';
import { startPreview, stopPreview } from '/bygg/preview.js';
import { renderSearch, search } from '/bygg/search.js';
import { renderSend } from '/bygg/send.js';
import { b, future, past, restore } from '/bygg/state.js';

export function render() {
  b.entries = assemble(b.slots, items, decoys, find);
  b.flagged = flags(b.entries);
  renderTally();
  renderQuestions();
  renderSearch();
  renderTypical();
  renderNotes();
  renderSend();
  renderDay();
  renderSelection();
  el('undo').disabled = !past.length;
  el('redo').disabled = !future.length;
  el('preview').disabled = !b.entries.length;
}

function toggleKeys() {
  const open = el('keys').hidden;
  el('keys').hidden = !open;
  el('keyshelp').setAttribute('aria-expanded', String(open));
}

function updateOsm() {
  const { lng, lat } = map.getCenter();
  el('osmlink').href = `https://www.openstreetmap.org/#map=${Math.round(map.getZoom()) + 1}/${lat.toFixed(5)}/${lng.toFixed(5)}`;
}

el('guide').addEventListener('toggle', () => { writeText(GUIDE_KEY, el('guide').open ? 'open' : 'closed'); });
el('keyshelp').addEventListener('click', toggleKeys);
map.on('moveend', updateOsm);
el('undo').addEventListener('click', undo);
el('redo').addEventListener('click', redo);
el('clearday').addEventListener('click', () => change(() => { b.slots = []; b.selected = -1; }));
el('preview').addEventListener('click', () => (b.previewing ? stopPreview() : startPreview(Math.max(0, b.selected))));

addEventListener('keydown', (e) => {
  if (el('sendbox').open) return;
  const typing = e.target.matches?.('input, textarea, select');
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z' && !typing) {
    e.preventDefault();
    if (e.shiftKey) redo(); else undo();
    return;
  }
  if (typing || mod) return;
  if (e.key === '?') { toggleKeys(); return; }
  if (e.key === 'Escape') {
    if (!el('keys').hidden) toggleKeys();
    else if (!el('pop').hidden) closePop();
    else if (b.previewing) stopPreview();
    else if (b.swapping) cancelSwap();
    else if (b.selected >= 0) select(-1);
    return;
  }
  if (b.previewing) {
    const choice = /^[1-9]$/.test(e.key) && el('player').querySelectorAll('.choices button')[Number(e.key) - 1];
    if (choice && !choice.disabled) { e.preventDefault(); choice.click(); }
    return;
  }
  if (e.key === '/') { e.preventDefault(); search.focus(); }
  else if (e.key === 'ArrowDown' || (e.key === 'j' && !e.altKey)) {
    e.preventDefault();
    if (e.altKey) shift(b.selected, b.selected + 1); else select(Math.min(b.entries.length - 1, b.selected + 1));
  } else if (e.key === 'ArrowUp' || (e.key === 'k' && !e.altKey)) {
    e.preventDefault();
    if (e.altKey) shift(b.selected, b.selected - 1); else if (b.selected > 0) select(b.selected - 1);
  } else if ((e.key === 'Backspace' || e.key === 'Delete') && b.selected >= 0) {
    e.preventDefault();
    remove(b.selected);
  }
});

({ slots: b.slots, notes: b.notes } = restore());
el('guide').open = readText(GUIDE_KEY) !== 'closed';
const heads = el('mix').tHead.rows[0].cells;
heads[1].dataset.tip = 'Hur många frågor av varje slag. Den lilla siffran är vad dagarna brukar ha.';
heads[2].dataset.tip = TYPE_TIPS.point;
heads[3].dataset.tip = TYPE_TIPS.identify;
heads[4].dataset.tip = `Direkt … om: ${TYPE_TIPS.neighbour}\nFrån A till B: ${TYPE_TIPS.route}`;
heads[4].classList.add('tip-end');
el('credit').maxLength = LIMITS.name;
el('daytitle').maxLength = LIMITS.title;
el('remark').maxLength = LIMITS.remark;
el('credit').value = b.credit;
el('daytitle').value = b.dayTitle;
el('remark').value = b.remark;
updateOsm();
b.selected = b.slots.length ? 0 : -1;
applyView();
render();
if (b.selected >= 0) frame(marksFor(b.entries[b.selected]));
el('narrowanyway').addEventListener('click', () => { el('narrow').hidden = true; });
