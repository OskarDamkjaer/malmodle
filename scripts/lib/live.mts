import { laterKey } from '../../app/daily.mts';
import { asked } from './record.mts';
import type { Deal } from './record.mts';

export const AHEAD = 60;
export const CODE = ['daily.mjs', 'questions.mjs', 'geo.mjs'];

export function behind(live: Deal, main: Deal, today: string, days = AHEAD): string[] {
  const out: string[] = [];
  for (let i = 0; i <= days; i++) {
    const day = laterKey(today, i);
    if (asked(live, day) !== asked(main, day)) out.push(day);
  }
  return out;
}
