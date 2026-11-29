export const SAVE_KEY = 'malmodle';
export const POSTED_KEY = 'malmodle-posted';
export const BUILDER_KEY = 'malmodle-builder';
const PLAYER_KEY = 'malmodle-player';
export const RESCUED_KEY = 'malmodle-rescued';
export const GREETED_KEY = 'malmodle-greeted';
export const DRAFT_KEY = 'malmodle-bygg';
export const GUIDE_KEY = 'malmodle-bygg-riktlinjer';
export const VIEW_KEY = 'malmodle-bygg-visa';
export const MAP_CACHE = 'malmo-map';

const PLAYER = /^[0-9a-f]{32}$/;
const box = (session: boolean): Storage => (session ? sessionStorage : localStorage);

export function readText(key: string, session = false): string | null {
  try { return box(session).getItem(key); } catch { return null; }
}

export function writeText(key: string, value: string, session = false): boolean {
  try { box(session).setItem(key, value); return true; } catch { return false; }
}

export function forget(key: string, session = false): void {
  try { box(session).removeItem(key); } catch {}
}

export function readJson(key: string): any {
  try { return JSON.parse(localStorage.getItem(key)!); } catch { return null; }
}

export function writeJson(key: string, value: unknown): boolean {
  try { return writeText(key, JSON.stringify(value)); } catch { return false; }
}

let sessionPlayer: string | undefined;

export function playerId(): string {
  const id = readText(PLAYER_KEY);
  if (id && PLAYER.test(id)) return id;
  const fresh = sessionPlayer ?? [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (!writeText(PLAYER_KEY, fresh)) sessionPlayer = fresh;
  return fresh;
}
