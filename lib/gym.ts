import { addDays, periodOf, weekday } from './dates.ts';
import { settingsFor, type Doc } from './plan.ts';

export type Split = 'push' | 'pull' | 'legs' | 'rest';
export const SPLITS: Record<Split, { name: string; works: string }> = {
  push: { name: 'Push', works: 'Chest, shoulders and triceps' },
  pull: { name: 'Pull', works: 'Back and biceps' },
  legs: { name: 'Leg', works: 'Legs and core' },
  rest: { name: 'Rest', works: 'No gym. Still get your steps in.' },
};
/** Five gym days, with the weekend free for the long study days. Keyed by weekday, 0 = Sunday. */
const WEEK: Record<string, Split> = { 1: 'push', 2: 'pull', 3: 'legs', 4: 'push', 5: 'pull', 6: 'rest', 0: 'rest' };
const MOVES: Record<Exclude<Split, 'rest'>, string> = {
  push: 'Bench press: 4 sets of 6 to 10\nIncline dumbbell press: 3 sets of 8 to 12\nShoulder press: 3 sets of 8 to 10\nSide raises: 3 sets of 12 to 15\nTriceps pushdown: 3 sets of 10 to 15\nPush-ups: 2 sets, stop 2 short of your limit',
  pull: 'Pull-ups or lat pulldown: 4 sets of 6 to 10\nSeated cable row: 3 sets of 8 to 12\nOne-arm dumbbell row: 3 sets of 8 to 12\nFace pulls: 3 sets of 12 to 15\nBarbell curl: 3 sets of 8 to 12\nHammer curl: 2 sets of 10 to 12',
  legs: 'Squat: 4 sets of 6 to 10\nRomanian deadlift: 3 sets of 8 to 10\nLeg press: 3 sets of 10 to 12\nLeg curl: 3 sets of 10 to 15\nCalf raises: 4 sets of 12 to 15\nPlank: 3 sets, 45 seconds each',
};
/** The week in use on a date. A new week applies from the day it was set, so earlier scores never change. */
export const splitOn = (doc: Doc, day: number, date = '9999'): Split => {
  const weeks = doc.gym?.weeks ?? {}, from = Object.keys(weeks).filter((d) => d <= date).sort().pop();
  return (from && weeks[from]['d' + day]) || WEEK[day];
};
export const splitFor = (doc: Doc, date: string) => splitOn(doc, weekday(date), date);
export const movesFor = (doc: Doc, s: Split): string => (s === 'rest' ? '' : doc.gym?.moves?.[s] ?? MOVES[s]);

/** What each measure stood at on a day: the value logged then, or the last one before it. */
export function standing(doc: Doc, date: string): Record<string, { value: number; date: string }> {
  const out: Record<string, { value: number; date: string }> = {};
  for (const d of Object.keys(doc.fitness).filter((x) => x <= date).sort()) for (const [id, value] of Object.entries(doc.fitness[d])) out[id] = { value, date: d };
  return out;
}
/** The fitness update opens in the last three days of a month and waits for a week after it. */
export function monthUpdate(doc: Doc, today: string): { month: string; from: string; to: string; due: boolean } {
  const start = settingsFor(doc, today).startDate;
  const span = (d: string) => { const p = periodOf('month', d); return { month: p.from, from: addDays(p.to, -2), to: p.to }; };
  const done = (s: { from: string; to: string }) => Object.keys(doc.fitness).some((d) => d >= s.from && d <= addDays(s.to, 7) && Object.keys(doc.fitness[d]).length);
  const last = span(addDays(periodOf('month', today).from, -1));
  if (last.to >= start && today <= addDays(last.to, 7) && !done(last)) return { ...last, due: true };
  const now = span(today);
  if (!done(now)) return { ...now, due: today >= now.from && now.to >= start };
  return { ...span(addDays(now.to, 1)), due: false };
}
