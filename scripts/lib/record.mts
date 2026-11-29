import { LAUNCH, laterKey } from '../../app/daily.mts';
import { SOONEST } from './made.mts';
import type { Played, Question, Recorded } from '../../types/game.ts';

export type Deal = (day: string) => Question[];

export const PLAYED = 'learn/played.json';

export const recordOf = (set: Question[]): Recorded[] => set.map((q) => ({
  target: q.target.name,
  type: q.type,
  ...(q.options && { options: q.options }),
  ...(q.decoys && { decoys: q.decoys.map(({ name, category, point }) => ({ name, category: category!, point })) }),
  ...(q.mixed && { mixed: q.mixed }),
  ...(q.from && { from: q.from.name }),
  ...(q.to && { to: q.to.name }),
  ...(q.side && { side: q.side }),
  ...(q.region && { region: q.region.name }),
}));

export const asked = (deal: Deal, day: string): string => {
  try { return JSON.stringify(recordOf(deal(day))); } catch (err) { return `error: ${(err as Error).message}`; }
};

export const reach = (today: string): string => laterKey(today, SOONEST);

export const lastOf = (days: Played): string => Object.keys(days).sort().at(-1) ?? laterKey(LAUNCH, -1);

export function record(days: Played, deal: Deal, today: string): Played {
  const out: Played = {};
  const end = [lastOf(days), reach(today)].sort()[1];
  for (let day = LAUNCH; day <= end; day = laterKey(day, 1)) out[day] = days[day] ?? recordOf(deal(day));
  return out;
}

export function recordProblems(days: Played, deal: Deal, names: Set<string>, today: string): string[] {
  const found: string[] = [];
  const moved = Object.keys(days).filter((day) => JSON.stringify(days[day]) !== asked(deal, day));
  if (moved.length) found.push(`these days are not recorded as the base deals them: ${moved.join(', ')}`);
  const last = lastOf(days);
  if (last < reach(today)) found.push(`${PLAYED} ends on ${last}, and a change of data needs it to reach ${reach(today)}, ${SOONEST} days ahead: run node scripts/record.mjs`);
  for (const day of Object.keys(days).filter((d) => d >= today)) {
    const gone = [...new Set(days[day].flatMap((r) => [r.target, r.from, r.to]))].filter((name) => name && !names.has(name));
    if (gone.length) found.push(`${day} is recorded and still to be played, and asks what is not in the game: ${gone.join(', ')}`);
  }
  return found;
}

export function written(days: Played): string {
  const day = ([key, set]: [string, Recorded[]]) => `    ${JSON.stringify(key)}: [\n${set.map((r) => `      ${JSON.stringify(r)}`).join(',\n')}\n    ]`;
  return `{\n  "days": {\n${Object.entries(days).map(day).join(',\n')}\n  }\n}\n`;
}
