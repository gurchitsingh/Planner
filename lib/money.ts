import { addDays, periodOf } from './dates.ts';
import type { Doc, Goal } from './plan.ts';

/** Money for a job. A monthly one is paid on the same day each month, up to `ended` when it has stopped. */
export type Job = { job: string; client: string; amount: number; date: string; monthly?: boolean; ended?: string };

/** The dates a job pays between two days. A job paid on the 31st pays on the last day of shorter months. */
export function paydays(j: Job, from: string, to: string): string[] {
  if (!j.monthly) return j.date >= from && j.date <= to ? [j.date] : [];
  const out: string[] = [], last = j.ended && j.ended < to ? j.ended : to;
  for (let m = periodOf('month', j.date > from ? j.date : from); m.from <= last; m = periodOf('month', addDays(m.to, 1))) {
    const day = m.from.slice(0, 8) + j.date.slice(8), d = day > m.to ? m.to : day;
    if (d >= j.date && d >= from && d <= last) out.push(d);
  }
  return out;
}
const total = (doc: Doc, from: string, to: string) =>
  Object.values(doc.money ?? {}).reduce((n, j) => n + j.amount * paydays(j, from, to).length, 0);

/** Expected is everything due in the period. Received is the part whose date has come. */
export function incomeIn(doc: Doc, from: string, to: string, today: string) {
  return { expected: total(doc, from, to), received: today < from ? 0 : total(doc, from, today < to ? today : to) };
}
/** A stopped job can start again as long as no payday was missed. */
export const canRestart = (j: Job, today: string) => !!j.ended && !paydays({ ...j, ended: undefined }, addDays(j.ended, 1), today).length;

/** Once there is income to count, the monthly income goal fills itself in: this month so far or last month, whichever is higher. */
export function goalsOn(doc: Doc, today: string): Record<string, Goal> {
  if (!doc.goals.income || !Object.keys(doc.money ?? {}).length) return doc.goals;
  const month = periodOf('month', today), before = periodOf('month', addDays(month.from, -1));
  return { ...doc.goals, income: { ...doc.goals.income, current: Math.max(total(doc, month.from, today), total(doc, before.from, before.to)) } };
}
