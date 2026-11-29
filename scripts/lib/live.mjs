import { dailySet, laterKey, setId } from '../../app/daily.mts';

export const AHEAD = 60;

const idOn = (quiz, day) => {
  try { return setId(dailySet(quiz.items, day, quiz.decoys ?? [], quiz.made)); } catch (err) { return `error: ${err.message}`; }
};

export function behind(live, main, today, days = AHEAD) {
  const out = [];
  for (let i = 0; i <= days; i++) {
    const day = laterKey(today, i);
    if (idOn(live, day) !== idOn(main, day)) out.push(day);
  }
  return out;
}
