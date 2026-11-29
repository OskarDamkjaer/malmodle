import { Map, AttributionControl, NavigationControl, addProtocol } from './vendor/maplibre-gl.mjs';
import { BAND_COLORS, PRACTICE, SAVE_KEY, SET_SIZE, band, dailySet, dateKey, guestDay, inPlay, onDay, practiceSet, recall, remember, setId, shareText, carry, arrive, verdict, issue, played } from './daily.mts';
import { crowdCard } from './crowd-view.js';
import { BUILDER_KEY, POSTED_KEY, RETRY, counted, pollDelay, posted, recentOthers, summarize, unlockedText, unlocks } from './crowd.mts';
import { TYPES, answerOf, formatDistance, readMore, several, MAX_SCORE } from './questions.mts';
import { namedLines, streetNear, tileAt } from './tiles.mts';
import {
  applyPalette, clear, clearPin, frameHome, frameItems, frameReveal, glowScored, hideLabels, pickScored, pinAt, placePin, setupLayers, show, showScored, showTap,
} from './map.js';

const el = (id) => document.getElementById(id);
const boot = el('boot');
let splashGone;
const booted = new Promise((resolve) => { splashGone = resolve; });
const bootmsg = el('bootmsg');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 760px)');

const HOME = 'malmodle.se';
const STUCK = 20000;
const RESCUED_KEY = 'malmodle-rescued';
const GREETED_KEY = 'malmodle-greeted';
const workers = 'serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname)) ? navigator.serviceWorker : null;
const controlled = Boolean(workers?.controller);
let watch;

function rescued() {
  try { return Boolean(sessionStorage.getItem(RESCUED_KEY)); } catch { return true; }
}

async function rescue() {
  if (!workers.controller || rescued()) return;
  try { sessionStorage.setItem(RESCUED_KEY, '1'); } catch { return; }
  console.warn('boot: stuck with the offline worker, starting over without it');
  try {
    for (const reg of await workers.getRegistrations()) await reg.unregister();
    for (const key of await caches.keys()) if (!key.startsWith('malmo-map')) await caches.delete(key);
  } catch (err) {
    console.warn('boot:', err);
  }
  location.reload();
}

function stir() {
  clearTimeout(watch);
  if (workers) watch = setTimeout(rescue, STUCK);
}

function settled() {
  clearTimeout(watch);
  try { sessionStorage.removeItem(RESCUED_KEY); } catch {}
}

function fail(what, err) {
  clearTimeout(watch);
  console.error(what, err);
  boot.classList.add('failed');
  boot.classList.remove('done');
  bootmsg.textContent = `${what}. ${err?.message ?? ''}`.trim();
}

function progress(fraction) {
  stir();
  el('bootbar').style.transform = `scaleX(${Math.max(0.04, Math.min(1, fraction))})`;
}

async function loadArchive(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  const total = Number(res.headers.get('content-length')) || 0;
  const chunks = [];
  let got = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    if (total) progress((got / total) * 0.9);
  }
  return new File(chunks, url.split('/').pop());
}

if (!document.createElement('canvas').getContext('webgl2')) {
  const err = new Error('Webbläsaren saknar stöd för WebGL2.');
  fail('Kartan kunde inte visas', err);
  throw err;
}

stir();
let playedHere = false;
let stale = false;

const idle = () => !playedHere || document.hidden;

function reloadWhenIdle() {
  if (!stale || !idle()) return;
  stale = false;
  location.reload();
}

function takeUpdate(reg) {
  if (controlled && reg.waiting && idle()) reg.waiting.postMessage('skip');
}

workers?.addEventListener('controllerchange', () => {
  if (!controlled) return;
  stale = true;
  reloadWhenIdle();
});

workers?.register('/sw.js', { scope: '/' }).then((reg) => {
  if (!reg) return;
  takeUpdate(reg);
  const watch = (next) => next?.addEventListener('statechange', () => { if (next.state === 'installed') takeUpdate(reg); });
  watch(reg.installing);
  reg.addEventListener('updatefound', () => watch(reg.installing));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { takeUpdate(reg); reloadWhenIdle(); } else reg.update().catch(() => {});
  });
}, (err) => console.warn('sw:', err));

let archive;
let archiveFile;
try {
  const protocol = new pmtiles.Protocol();
  addProtocol('pmtiles', protocol.tile);
  archiveFile = await loadArchive('/malmo.pmtiles');
  archive = new pmtiles.PMTiles(new pmtiles.FileSource(archiveFile));
  protocol.add(archive);
} catch (err) {
  fail('Kartan kunde inte laddas', err);
  throw err;
}

const style = await fetch('/style.json').then((r) => r.json());
style.sprite = location.origin + style.sprite;
style.glyphs = location.origin + style.glyphs;

const header = await archive.getHeader();

const map = new Map({
  container: 'map',
  style,
  center: [header.centerLon, header.centerLat],
  zoom: 12,
  minZoom: 9,
  maxZoom: header.maxZoom + 2,
  maxBounds: [[header.minLon - 1, header.minLat - 0.5], [header.maxLon + 1, header.maxLat + 0.5]],
  bearing: 0,
  pitch: 0,
  dragRotate: false,
  doubleClickZoom: false,
  pitchWithRotate: false,
  touchPitch: false,
  rollEnabled: false,
  attributionControl: false,
  maplibreLogo: false,
  fadeDuration: 120,
  locale: { 'NavigationControl.ZoomIn': 'Zooma in', 'NavigationControl.ZoomOut': 'Zooma ut' },
});
map.touchZoomRotate.disableRotation();
map.keyboard.disableRotation();
map.addControl(new AttributionControl({ compact: false }), 'bottom-right');
map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
window.map = map;

let items = [];
let today = [];
let decoys = [];
let made;
let byName = new globalThis.Map();
let key = '';
let set = [];
let index = 0;
let results = [];
let phase = 'loading';
let practicing = null;
let aimed = false;
let holding = null;
const HOLD = 400;
const HOLD_QUIET = 200;
const HOLD_SLOP = 8;
const PIN_HINT = `${matchMedia('(pointer: coarse)').matches ? 'Tryck' : 'Klicka'} eller håll inne för att gissa`;
const PIN_HEIGHT = 42;
const PIN_ROOM = 12;

const current = () => set[index];
const typeOf = (q) => TYPES[q.type];
const sum = (list) => list.reduce((a, b) => a + b, 0);

function hide(...ids) { for (const id of ids) el(id).hidden = true; }
function reveal(...ids) { for (const id of ids) el(id).hidden = false; }

function renderDots() {
  const dots = el('dots');
  dots.replaceChildren();
  set.forEach((_, i) => {
    const li = document.createElement('li');
    if (results[i]) li.dataset.band = band(results[i].result.score);
    if (i === index && phase !== 'end') li.dataset.current = '';
    dots.append(li);
  });
  dots.setAttribute('aria-label', `Fråga ${index + 1} av ${set.length}`);
}

function setKey() {
  key = dateKey();
  today = onDay(inPlay(items, key), key);
  byName = new globalThis.Map(today.map((it) => [it.name, it]));
}

function start() {
  setKey();
  practicing = null;
  play(dailySet(items, key, decoys, made));
}

function resume() {
  setKey();
  practicing = null;
  const questions = dailySet(items, key, decoys, made);
  const answered = recall(arrived(questions), key, questions);
  if (!answered.length) forget();
  try {
    play(questions, answered);
  } catch (err) {
    console.error(err);
    forget();
    play(questions);
  }
}

function loadSaved() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}

function arrived(questions) {
  const saved = loadSaved();
  const code = new URLSearchParams(location.hash.slice(1)).get('runda');
  if (!code) return saved;
  history.replaceState(null, '', location.pathname + location.search);
  const round = arrive(saved, code, key, questions);
  if (round !== saved) try { localStorage.setItem(SAVE_KEY, JSON.stringify(round)); } catch {}
  return round;
}

function forget() {
  try { localStorage.removeItem(SAVE_KEY); } catch {}
}

function save(finished) {
  if (practicing) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(remember(loadSaved(), { key, set, results, finished })));
  } catch {}
}

function practise(kind) {
  setKey();
  practicing = kind;
  play(practiceSet(items, { key, category: kind.id, seed: Math.floor(Math.random() * 2 ** 32), decoys, made }));
}

function play(questions, answered = []) {
  stopFollowing();
  comparing += 1;
  cancelAnimationFrame(counting.get(el('endscore')));
  cheering = false;
  scoreCounted = false;
  chartSettled = false;
  stopConfetti();
  set = questions;
  results = answered;
  index = results.length;
  hide('end', 'result', 'info', 'guest', 'start');
  delete document.body.dataset.ended;
  delete document.body.dataset.mapview;
  el('endmap').textContent = 'Visa på kartan';
  hideLabels();
  showScored([]);
  if (index === set.length) finish();
  else if (!index && maker() && !greeted()) greet();
  else ask();
}

const maker = () => (!practicing && made?.[key]) || null;
const makerName = () => maker().by ?? 'en spelare';

function greeted() {
  try { return sessionStorage.getItem(GREETED_KEY) === key; } catch { return false; }
}

function greet() {
  phase = 'greeting';
  clear();
  hide('question', 'choices', 'guess');
  delete document.body.dataset.answered;
  delete document.body.dataset.pointing;
  hint(false);
  el('guestday').textContent = guestDay(key);
  el('guestby').textContent = makerName();
  el('guestwhat').textContent = maker().title ? `”${maker().title}”` : 'dagens frågor';
  reveal('guest', 'start');
  el('begin').focus({ preventScroll: true });
  requestAnimationFrame(() => frameHome(today));
}

function begin() {
  hide('guest', 'start');
  ask();
}

function ask() {
  const q = current();
  const type = typeOf(q);
  const { title, detail } = type.prompt(q);
  phase = 'asking';
  if (maker()) try { sessionStorage.setItem(GREETED_KEY, key); } catch {}
  clear();
  renderDots();
  el('detail').textContent = detail ?? '';
  el('prompt').textContent = title;
  hide('result', 'info', 'guess');
  delete document.body.dataset.answered;
  reveal('question');
  if (type.input === 'map') document.body.dataset.pointing = '';
  else delete document.body.dataset.pointing;
  stopHold();
  delete el('result').dataset.still;
  hint(type.input === 'map' && index === 0);
  if (type.input === 'map' && aimed) map.getCanvas().focus({ preventScroll: true });

  const choices = el('choices');
  choices.replaceChildren();
  if (type.input === 'choice') {
    q.options.forEach((option, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = option[0].toUpperCase() + option.slice(1);
      b.setAttribute('aria-keyshortcuts', String(i + 1));
      b.addEventListener('click', (e) => answer(option, e.detail === 0));
      choices.append(b);
    });
    choices.dataset.count = q.options.length;
    reveal('choices');
  } else {
    hide('choices');
  }

  show(type.showing(q).map(({ item, named, role = 'context' }) => ({ item, named, role })));
  const view = type.view(q);
  requestAnimationFrame(() => {
    if (pinAt()) return;
    if (view === 'home') frameHome(today);
    else frameItems(view.items, view.context);
  });
}

async function clickedStreet(tap) {
  const cos = Math.cos((tap[1] * Math.PI) / 180);
  const reach = (12 * 40075016.686 * cos) / (512 * 2 ** map.getZoom());
  const tiles = new globalThis.Map();
  for (const [dx, dy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const tile = tileAt([tap[0] + (dx * reach) / (111320 * cos), tap[1] + (dy * reach) / 111320], header.maxZoom);
    tiles.set(`${tile.x}/${tile.y}`, tile);
  }
  const lines = [];
  for (const tile of tiles.values()) {
    const found = await archive.getZxy(tile.z, tile.x, tile.y).catch(() => null);
    if (found) lines.push(...namedLines(new Uint8Array(found.data), tile, 'transportation_name'));
  }
  const street = streetNear(lines, tap, reach);
  return street && (byName.get(street.name)?.kind === 'street' ? byName.get(street.name) : street);
}

function hint(on) {
  el('pinhint').textContent = PIN_HINT;
  if (on) document.body.dataset.hinting = '';
  else delete document.body.dataset.hinting;
}

function keepClear() {
  const spot = pinAt();
  if (!spot) return;
  const { y } = map.project(spot);
  const question = el('question');
  const top = question.offsetTop + question.offsetHeight + PIN_HEIGHT + PIN_ROOM;
  const bottom = el('guess').offsetTop - PIN_ROOM;
  const shift = y > bottom ? y - bottom : y < top ? y - top : 0;
  if (shift) map.panBy([0, shift], { duration: 250 });
}

function place(at) {
  map.stop();
  placePin(at, keepClear);
  hint(false);
  reveal('guess');
  keepClear();
}

function unplace() {
  clearPin();
  hint(phase === 'asking' && index === 0);
  hide('guess');
}

function stopHold() {
  if (!holding) return;
  clearTimeout(holding.timer);
  holding.ring.remove();
  holding = null;
}

function startHold(e) {
  stopHold();
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ring.setAttribute('class', 'hold');
  ring.setAttribute('viewBox', '0 0 64 64');
  ring.setAttribute('aria-hidden', 'true');
  ring.style.cssText = `left: ${e.clientX}px; top: ${e.clientY}px; --quiet: ${HOLD_QUIET}ms; --fill: ${HOLD - HOLD_QUIET}ms`;
  ring.innerHTML = '<circle cx="32" cy="32" r="22" pathLength="100"/>';
  document.body.append(ring);
  const box = map.getContainer().getBoundingClientRect();
  const point = [e.clientX - box.left, e.clientY - box.top];
  holding = {
    ring,
    start: [e.clientX, e.clientY],
    timer: setTimeout(() => {
      const { lng, lat } = map.unproject(point);
      stopHold();
      answer([lng, lat]);
    }, HOLD),
  };
}

async function answer(value, keyed = false) {
  if (phase !== 'asking') return;
  phase = 'grading';
  stopHold();
  if (!el('guess').hidden) el('result').dataset.still = '';
  clearPin();
  hint(false);
  hide('guess');
  playedHere = true;
  aimed = keyed;
  delete document.body.dataset.pointing;
  const q = current();
  const type = typeOf(q);
  const street = type.input === 'map' && q.target.kind === 'street' ? await clickedStreet(value).catch(() => undefined) : undefined;
  const result = type.grade(q, value, today, street);
  results.push({ q, result });
  save(false);
  phase = 'answered';
  navigator.vibrate?.(result.score === MAX_SCORE ? 15 : [10, 60, 10]);

  el('points').textContent = `${result.score}`;
  el('points').dataset.band = band(result.score);

  if (type.input === 'map') revealPoint(q, result);
  else revealChoice(q, result);

  renderDots();
  hide('choices');
  showInfo(q.target);
  reveal('result');
  el('next').textContent = index + 1 < set.length ? 'Nästa' : practicing ? 'Se resultat' : 'Se dagens resultat';
  el('next').focus({ preventScroll: true });
}

function showInfo(item, played) {
  el('infolabel').textContent = item.label;
  el('infoname').textContent = item.name;
  el('infoabout').textContent = item.about ?? '';
  el('infoscore').hidden = !played;
  if (played) {
    const pill = el('infopoints');
    pill.textContent = String(played.result.score);
    pill.dataset.band = band(played.result.score);
    el('infooutcome').textContent = outcome(played);
  }
  const more = readMore(item);
  el('infosource').hidden = !more;
  if (more) {
    el('infosource').textContent = more.text;
    el('infosource').href = more.href;
  }
  const [lng, lat] = item.streetview ?? item.point;
  el('infostreet').href = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;

  const figure = el('infophoto');
  figure.replaceChildren();
  const photo = item.photos?.[0];
  if (photo) {
    const img = document.createElement('img');
    img.src = photo.src;
    img.alt = item.name;
    img.loading = 'lazy';
    const credit = document.createElement('figcaption');
    const link = document.createElement('a');
    link.href = photo.source;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = `Foto: ${photo.author}, ${photo.licence}`;
    credit.append(link);
    figure.append(img, credit);
  }
  figure.hidden = !photo;
  document.body.dataset.answered = '';
  reveal('info');
}

function revealPoint(q, result) {
  const marks = q.region ? [{ item: q.region, role: 'context', named: true }] : [];
  marks.push({ item: { ...q.target, geometry: answerOf(q) }, role: 'answer', named: true });
  if (result.hit) marks.push({ item: result.hit, role: 'hit', named: true });
  show(marks);
  showTap(result.tap, result.near);
  el('verdict').textContent = result.score === MAX_SCORE ? 'Mitt i prick' : `${formatDistance(result.distance)} bort`;
  el('explain').textContent = result.hit ? `Det där var ${result.hit.name}.` : several(q.target) ? branches(q, result) : '';
  const shown = q.region ? [q.region.geometry] : several(q.target) ? [] : [q.target.geometry];
  requestAnimationFrame(() => frameReveal(shown, several(q.target) ? [result.tap, result.near] : [result.tap]));
}

function branches(q, result) {
  const count = answerOf(q).coordinates.length;
  const text = `${q.target.name} finns på ${count === 1 ? 'ett ställe' : `${count} ställen`} i ${q.region?.name ?? 'Malmö'}.`;
  return result.outside ? `${text} Den du pekade ut ligger utanför ${q.region.name}.` : text;
}

function revealChoice(q, result) {
  const right = result.score === MAX_SCORE;
  el('verdict').textContent = right ? 'Rätt' : result.score > 0 ? 'Nära' : 'Fel';
  const marks = [];
  const add = (item, role) => { if (item) marks.push({ item, role, named: true }); };

  if (q.type === 'identify') {
    add(q.target, 'answer');
    if (!right) add(byName.get(result.choice) ?? q.decoys?.find((it) => it.name === result.choice), 'hit');
    el('explain').textContent = right ? `Det är ${q.target.name}.` : `Det är ${q.target.name}, inte ${result.choice}.`;
  } else if (q.type === 'route') {
    add(q.from, 'context');
    add(q.to, 'context');
    add(q.target, 'answer');
    if (!right) add(byName.get(result.choice), 'hit');
    el('explain').textContent = right
      ? `${q.target.name} går från ${q.from.name} till ${q.to.name}.`
      : `Det är ${q.target.name}, inte ${result.choice}.`;
  } else if (q.type === 'neighbour') {
    add(q.from, 'context');
    add(q.target, 'answer');
    let text = `Direkt ${q.side} om ${q.from.name} ligger ${q.target.name}.`;
    if (!right) {
      add(byName.get(result.choice), 'hit');
      const side = Object.entries(q.from.beside ?? {}).find(([, n]) => n === result.choice)?.[0];
      text += side ? ` ${result.choice} ligger ${side} om ${q.from.name}.` : '';
    }
    el('explain').textContent = text;
  }

  show(marks);
  requestAnimationFrame(() => frameReveal(marks.map((m) => m.item.geometry), []));
}

function next() {
  if (phase !== 'answered') return;
  index += 1;
  if (index < set.length) { ask(); return; }
  cheering = sum(results.map((r) => r.result.score)) === FULL;
  finish();
}

function outcome({ q, result }) {
  if (typeOf(q).input === 'map') {
    return result.score === MAX_SCORE ? 'Mitt i prick.' : `${formatDistance(result.distance)} bort.`;
  }
  return result.score === MAX_SCORE ? 'Rätt.' : `Du svarade ${result.choice}.`;
}

const counting = new WeakMap();

function countUp(node, total, done) {
  cancelAnimationFrame(counting.get(node));
  if (reducedMotion) { node.textContent = String(total); done?.(); return; }
  const startAt = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - startAt) / 900);
    node.textContent = String(Math.round(total * (1 - (1 - t) ** 3)));
    if (t < 1) counting.set(node, requestAnimationFrame(step));
    else done?.();
  };
  counting.set(node, requestAnimationFrame(step));
}

const FULL = SET_SIZE * MAX_SCORE;
let cheering = false;
let scoreCounted = false;
let chartSettled = false;
let stopConfetti = () => {};

function cheer() {
  const crowd = el('end').dataset.crowd;
  const chart = crowd === 'shown' && card?.ready();
  const shown = chart ? chartSettled : scoreCounted && crowd !== 'asking';
  if (!cheering || !shown || phase !== 'end' || 'mapview' in document.body.dataset) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  cheering = false;
  const turn = comparing;
  try {
    const css = getComputedStyle(document.documentElement);
    const colors = [...Object.values(BAND_COLORS), ...['--accent', '--ink'].map((name) => css.getPropertyValue(name).trim())].filter(Boolean);
    import('./confetti.js')
      .then(({ confetti }) => {
        if (turn !== comparing || phase !== 'end') return;
        if ('mapview' in document.body.dataset) cheering = true;
        else stopConfetti = confetti(colors);
      })
      .catch((err) => console.error('Konfetti', err));
  } catch (err) {
    console.error('Konfetti', err);
  }
}

function countScore(total) {
  scoreCounted = false;
  countUp(el('endscore'), total, () => {
    scoreCounted = true;
    cheer();
  });
}

function finish() {
  phase = 'end';
  save(true);
  clear();
  hide('question', 'result', 'info', 'choices');
  delete document.body.dataset.answered;
  document.body.dataset.ended = '';
  const scores = results.map((r) => r.result.score);
  const total = sum(scores);
  const max = set.length * MAX_SCORE;
  el('enddate').textContent = practicing
    ? `Övning · ${practicing.label}`
    : `${new Date().toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' })} · Nr ${issue(key)}`;
  el('sharecard').hidden = Boolean(practicing);
  el('practise').setAttribute('aria-expanded', String(Boolean(practicing)));
  el('kinds').hidden = !practicing;
  el('endmax').textContent = `av ${max}`;
  el('endverdict').textContent = verdict(total, max, !practicing);
  el('endby').hidden = !maker();
  if (maker()) el('endby').textContent = maker().title ? `”${maker().title}”, inskickat av ${makerName()}.` : `Inskickat av ${makerName()}.`;
  if (!practicing) unlock(unlocks({ total }));
  renderBuilder();
  renderSquares();
  el('elsewhere').hidden = Boolean(practicing) || location.hostname === HOME;
  el('elsewherelink').href = `https://${HOME}/#runda=${carry({ key, set, results })}`;
  el('sharenative').hidden = !navigator.share;
  el('report').href = reportLink();
  el('again').textContent = practicing ? 'Dagens omgång' : 'Spela igen';
  offerInstall();
  compare();
  countScore(total);

  reveal('end');
  el('end').scrollTop = 0;
  spreadOut();
  el(practicing ? 'again' : 'share').focus({ preventScroll: true });
}

function unlocked() {
  try { return JSON.parse(localStorage.getItem(BUILDER_KEY)); } catch { return null; }
}

function unlock(why, streak) {
  if (!why || unlocked()?.day === key) return;
  try { localStorage.setItem(BUILDER_KEY, JSON.stringify({ why, day: key, ...(why === 'streak' && { streak }) })); } catch {}
  renderBuilder();
}

function renderBuilder() {
  const got = unlocked();
  const today = !practicing && got?.day === key;
  el('builder').hidden = !today;
  el('builderwhy').textContent = today ? unlockedText(got.why, got.streak) : '';
}

const PLAYER_KEY = 'malmodle-player';
let sessionPlayer;

function newPlayer() {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function playerId() {
  try {
    let id = localStorage.getItem(PLAYER_KEY);
    if (!/^[0-9a-f]{32}$/.test(id ?? '')) {
      id = newPlayer();
      localStorage.setItem(PLAYER_KEY, id);
    }
    return id;
  } catch {
    sessionPlayer ??= newPlayer();
    return sessionPlayer;
  }
}

const PATIENCE = 1500;
let card = null;
let following = null;
let comparing = 0;

function stopFollowing() {
  following?.stop();
  following = null;
}

async function fetchDay(url) {
  try {
    const res = await fetch(url);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

async function postResult(body) {
  for (let tries = 0; ; tries++) {
    try {
      const res = await fetch('/api/result', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
      if (res.ok) return await res.json();
      if (res.status < 500 || tries) return null;
    } catch {
      if (tries) return null;
    }
    await new Promise((r) => setTimeout(r, RETRY));
  }
}

async function ownResult(day, id, scores) {
  let saved = null;
  try { saved = posted(JSON.parse(localStorage.getItem(POSTED_KEY)), day, id); } catch {}
  if (saved) {
    const file = await fetchDay(saved.poll);
    if (counted(saved, file)) return { you: saved.you, poll: saved.poll, day: file };
  }
  const reply = await postResult(JSON.stringify({ day, set: id, player: playerId(), scores }));
  if (reply?.poll) {
    const mine = { day, set: id, you: reply.you, poll: reply.poll, players: reply.day.players };
    try { localStorage.setItem(POSTED_KEY, JSON.stringify(mine)); } catch {}
  }
  return reply;
}

async function compare() {
  hide('crowd');
  stopFollowing();
  chartSettled = false;
  const turn = ++comparing;
  const end = el('end');
  delete end.dataset.crowd;
  if (practicing) return;
  const scores = results.map((r) => r.result.score);
  end.dataset.crowd = 'asking';
  const slow = setTimeout(() => {
    if (end.dataset.crowd !== 'asking' || turn !== comparing) return;
    end.dataset.crowd = 'slow';
    countScore(sum(scores));
  }, PATIENCE);
  try {
    const reply = await ownResult(key, setId(set), scores);
    await booted;
    if (!reply || turn !== comparing || phase !== 'end' || practicing) return;
    const { you, day, poll } = reply;
    card ??= crowdCard({
      onPractise: () => { if (el('kinds').hidden) toggleKinds(); el('kinds').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); },
      onRefresh: () => following?.restart(),
    });
    el('crowd').replaceChildren(card.node);
    const names = set.map((q) => q.target.name);
    const tries = played(loadSaved(), key, set).slice(1);
    const settled = () => {
      if (turn !== comparing) return;
      chartSettled = true;
      cheer();
    };
    const show = (d) => {
      const crowd = summarize(d, you);
      unlock(unlocks({ total: you.total, streak: you.streak, crowd }), you.streak);
      card.update(crowd, names, { recent: recentOthers(d, you, Date.now()), tries, settled });
    };
    reveal('crowd');
    show(day);
    end.dataset.crowd = 'shown';
    cheer();
    if (poll) following = follow(poll, day, show);
  } catch {} finally {
    clearTimeout(slow);
    if (turn === comparing && end.dataset.crowd === 'asking') countScore(sum(scores));
    if (turn === comparing && ['asking', 'slow'].includes(end.dataset.crowd)) delete end.dataset.crowd;
  }
}

function follow(url, first, show) {
  let latest = first;
  let started = Date.now();
  let timer = 0;
  let stopped = false;

  const ask = async () => {
    const day = await fetchDay(url);
    if (!day || stopped || day.players < latest.players) return;
    latest = day;
    show(day);
  };

  const schedule = () => {
    clearTimeout(timer);
    if (stopped || document.hidden) return;
    const delay = pollDelay(Date.now() - started);
    if (delay === null) { card.pause(new Date()); return; }
    timer = setTimeout(async () => { await ask(); schedule(); }, delay);
  };

  const visible = async () => {
    if (document.hidden) { clearTimeout(timer); return; }
    await ask();
    schedule();
  };

  document.addEventListener('visibilitychange', visible);
  card.pause(null);
  schedule();

  return {
    stop() {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
    },
    async restart() {
      started = Date.now();
      card.pause(null);
      await ask();
      schedule();
    },
  };
}

function resultText() {
  return shareText({
    key,
    scores: results.map((r) => r.result.score),
    url: `${location.origin}/`,
  });
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

let copiedTimer;
async function share() {
  const ok = await copy(resultText());
  const button = el('share');
  button.textContent = ok ? 'Kopierat ✓' : 'Kunde inte kopiera';
  button.dataset.state = ok ? 'done' : 'failed';
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => {
    button.textContent = 'Kopiera resultat';
    delete button.dataset.state;
  }, 2500);
}

async function shareNative() {
  try {
    await navigator.share({ text: resultText() });
  } catch (err) {
    if (err.name !== 'AbortError') share();
  }
}

function reportLink() {
  const body = [
    `Datum: ${key}`,
    `Webbläsare: ${navigator.userAgent}`,
    '',
    'Vad blev fel?',
    '',
  ].join('\n');
  const url = new URL('https://github.com/OskarDamkjaer/malmodle/issues/new');
  url.searchParams.set('body', body);
  return url.href;
}

let installEvent = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iPhone|iPod/.test(navigator.userAgent);
const firefox = /Android.*Firefox\//.test(navigator.userAgent);
const phone = navigator.userAgentData?.mobile
  ?? (ios || /Android.*Mobile/.test(navigator.userAgent) || matchMedia('(pointer: coarse) and (max-width: 599px)').matches);

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
  if (phase === 'end') offerInstall();
});
addEventListener('appinstalled', () => {
  installEvent = null;
  if (phase === 'end') offerInstall();
});

function offerInstall() {
  const text = !phone || standalone() ? null
    : installEvent ? 'Lägg Malmödle på hemskärmen, så är nästa omgång ett tryck bort.'
    : ios ? 'Lägg Malmödle på hemskärmen: tryck på Dela och välj Lägg till på hemskärmen.'
    : firefox ? 'Lägg Malmödle på hemskärmen: öppna menyn ⋮ och välj Lägg till på startskärmen.'
    : null;
  el('install').hidden = !text;
  el('installtext').textContent = text ?? '';
  el('installbutton').hidden = !installEvent;
}

async function install() {
  const event = installEvent;
  if (!event) return;
  installEvent = null;
  offerInstall();
  try {
    await event.prompt();
    await event.userChoice;
  } catch {}
  offerInstall();
}

function renderKinds() {
  const list = el('kinds');
  for (const kind of PRACTICE) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = kind.label;
    b.addEventListener('click', () => practise(kind));
    list.append(b);
  }
}

function toggleKinds() {
  const open = el('kinds').hidden;
  el('kinds').hidden = !open;
  el('practise').setAttribute('aria-expanded', String(open));
}

function spreadOut() {
  showScored(results.map(({ q, result }) => ({ item: q.target, color: BAND_COLORS[band(result.score)] })));
  requestAnimationFrame(() => frameItems(results.map((r) => r.q.target), 300));
}

function showPlace(r) {
  showInfo(r.q.target, r);
  markSquare(r);
  requestAnimationFrame(() => frameItems(results.map((x) => x.q.target), 300));
}

function renderSquares() {
  el('endsquares').replaceChildren(...results.map((r) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sq';
    b.dataset.band = band(r.result.score);
    b.setAttribute('aria-label', `${r.q.target.name}, ${r.result.score} poäng`);
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pickSquare(r); });
    b.addEventListener('click', () => {
      if (!wide.matches && !('mapview' in document.body.dataset)) toggleMapView();
      pickSquare(r);
    });
    return b;
  }));
}

function pickSquare(r) {
  showInfo(r.q.target, r);
  markSquare(r);
  requestAnimationFrame(() => frameItems([r.q.target], 400));
}

function markSquare(r) {
  glowScored(r?.q.target.name);
  [...el('endsquares').children].forEach((b, i) => b.toggleAttribute('aria-current', results[i] === r));
}

function toggleMapView() {
  const on = !('mapview' in document.body.dataset);
  if (on) document.body.dataset.mapview = '';
  else delete document.body.dataset.mapview;
  if (on) stopConfetti();
  else cheer();
  el('endmap').textContent = on ? 'Visa resultatet' : 'Visa på kartan';
  closePlace();
  requestAnimationFrame(() => frameItems(results.map((r) => r.q.target), 300));
}

function closePlace() {
  hide('info');
  markSquare(null);
}

map.on('click', (e) => {
  if (phase === 'asking' && typeOf(current()).input === 'map') {
    place([e.lngLat.lng, e.lngLat.lat]);
  } else if (phase === 'end') {
    const name = pickScored(e.point);
    const r = results.find((x) => x.q.target.name === name);
    if (r) showPlace(r);
    else closePlace();
  }
});

const surface = map.getCanvasContainer();
surface.addEventListener('pointerdown', (e) => {
  if (phase !== 'asking' || typeOf(current()).input !== 'map' || !e.isPrimary || e.target.closest('.pin')) return;
  startHold(e);
});
surface.addEventListener('pointermove', (e) => {
  if (holding && Math.hypot(e.clientX - holding.start[0], e.clientY - holding.start[1]) > HOLD_SLOP) stopHold();
});
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, stopHold);
surface.addEventListener('touchstart', (e) => { if (e.touches.length > 1) stopHold(); }, { passive: true });
map.on('movestart', (e) => { if (e.originalEvent) stopHold(); });

map.on('mousemove', (e) => {
  if (phase !== 'end') return;
  map.getCanvas().style.cursor = pickScored(e.point) ? 'pointer' : '';
});

el('next').addEventListener('click', next);
el('begin').addEventListener('click', begin);
el('guessbutton').addEventListener('click', () => answer(pinAt()));
el('unpin').addEventListener('click', unplace);
el('share').addEventListener('click', share);
el('sharenative').addEventListener('click', shareNative);
el('practise').addEventListener('click', toggleKinds);
el('again').addEventListener('click', start);
el('installbutton').addEventListener('click', install);
el('infoclose').addEventListener('click', closePlace);
el('endmap').addEventListener('click', toggleMapView);
el('maptipbutton').addEventListener('click', (e) => {
  const open = e.currentTarget.getAttribute('aria-expanded') !== 'true';
  e.currentTarget.setAttribute('aria-expanded', String(open));
});

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (phase === 'asking' && 'pointing' in document.body.dataset && document.activeElement === map.getCanvas() && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    const canvas = map.getCanvas();
    const { lng, lat } = map.unproject([canvas.clientWidth / 2, canvas.clientHeight / 2]);
    answer(pinAt() ?? [lng, lat], true);
  } else if (phase === 'asking' && /^[1-9]$/.test(e.key)) {
    const button = el('choices').children[Number(e.key) - 1];
    if (button && !el('choices').hidden) { e.preventDefault(); button.click(); }
  } else if (phase === 'answered' && e.key === 'Enter' && document.activeElement !== el('next')) {
    e.preventDefault();
    next();
  } else if (phase === 'end' && e.key === 'Escape') {
    closePlace();
  }
});

map.on('load', async () => {
  try {
    applyPalette(map);
    ({ items, decoys = [], made } = await fetch('/data/quiz.json').then((r) => r.json()));
    setupLayers(map);
  } catch (err) {
    fail('Frågorna kunde inte laddas', err);
    return;
  }
  progress(1);
  renderKinds();
  resume();
  settled();
  setTimeout(() => {
    boot.classList.add('done');
    setTimeout(splashGone, reducedMotion ? 0 : 450);
  }, Math.max(reducedMotion ? 0 : 250, 500 - performance.now()));
});

if (workers && !controlled) {
  workers.ready.then((reg) => reg.active?.postMessage({ url: '/malmo.pmtiles', file: archiveFile }));
}
