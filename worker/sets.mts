import { dailySet, setId } from '../app/daily.mts';
import type { Decoy, Item, Made, Played } from '../types/game.ts';
import type { Assets, Env } from '../types/worker.ts';

type Loaded = { items: Item[], decoys: Decoy[], made: Made, played: Played, sets: Map<string, string> };

const QUIZ = '/data/quiz.json';
const loaded = new WeakMap<Assets, Promise<Loaded>>();

async function items(env: Env, url: string): Promise<Loaded | null> {
  if (!env.ASSETS) return null;
  if (!loaded.has(env.ASSETS)) {
    const loading = env.ASSETS.fetch(new Request(new URL(QUIZ, url)))
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`${QUIZ}: ${res.status}`))))
      .then((quiz): Loaded => ({ items: quiz.items, decoys: quiz.decoys ?? [], made: quiz.made, played: quiz.played, sets: new Map() }));
    loaded.set(env.ASSETS, loading);
    loading.catch(() => loaded.delete(env.ASSETS!));
  }
  return loaded.get(env.ASSETS)!;
}

export async function daySet(env: Env, url: string, day: string): Promise<string | null> {
  try {
    const quiz = await items(env, url);
    if (!quiz) return null;
    if (!quiz.sets.has(day)) quiz.sets.set(day, setId(dailySet(quiz.items, day, quiz.decoys, quiz.made, quiz.played)));
    return quiz.sets.get(day)!;
  } catch (err) {
    console.error('sets:', err);
    return null;
  }
}
