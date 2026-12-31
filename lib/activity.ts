import { addDays, rangeOf } from './dates.ts';
import { splitFor } from './gym.ts';
import { dayScore, planFor, settingsFor, taskFraction, type Doc, type TaskId } from './plan.ts';

export type Square = { date: string; done: number; of: number; level: 0 | 1 | 2 | 3 | 4 };

/** What each shade means, strongest last. */
export const SHADES = ['Nothing done', 'Very little done', 'About halfway', 'Almost everything done', 'Excellent, everything done'];
const levelOf = (part: number): Square['level'] => (part >= 1 ? 4 : part >= 0.7 ? 3 : part >= 0.4 ? 2 : part > 0 ? 1 : 0);

/** One square a day, shaded by how many of that day's tasks were finished. */
export const activity = (doc: Doc, from: string, to: string): Square[] => rangeOf(from, to).map((date) => {
  const tasks = planFor(doc, date).tasks, done = tasks.filter((t) => taskFraction(doc, date, t) >= 1).length;
  return { date, done, of: tasks.length, level: levelOf(done / tasks.length) };
});

export type Streak = { now: number; best: number };
/** Days in a row. Today adds to the streak once done, and does not break it before the day is over. Days a task is not planned are skipped. */
function streak(from: string, today: string, test: (d: string) => boolean | null): Streak {
  let now = 0, best = 0;
  for (const d of from <= today ? rangeOf(from, today) : []) {
    const ok = test(d);
    if (ok) best = Math.max(best, ++now);
    else if (ok === false && d !== today) now = 0;
  }
  return { now, best };
}
const firstDay = (doc: Doc, today: string) => {
  const start = settingsFor(doc, today).startDate;
  return start <= today ? start : addDays(today, 1);
};
export const habitStreak = (doc: Doc, id: TaskId, today: string): Streak => streak(firstDay(doc, today), today, (d) => {
  const t = planFor(doc, d).tasks.find((x) => x.id === id);
  if (!t || (id === 'gym' && splitFor(doc, d) === 'rest')) return null;
  return taskFraction(doc, d, t) >= 1;
});
export const dayStreak = (doc: Doc, today: string, atLeast: number): Streak =>
  streak(firstDay(doc, today), today, (d) => dayScore(doc, d) >= atLeast);
