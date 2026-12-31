import { addDays, fmt, rangeOf, type Period } from './dates.ts';
import { reading } from './extras.ts';
import { standing } from './gym.ts';
import { incomeIn } from './money.ts';
import { piecesBetween } from './content.ts';
import { MEASURES, dayScore, periodScore, rate, type Doc } from './plan.ts';
import type { Review } from './review.ts';

const whole = (n: number) => Math.round(n).toLocaleString('en-IN');
const some = (n: number, one: string, many = one + 's') => `${whole(n)} ${n === 1 ? one : many}`;
const list = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} and ${x[x.length - 1]}`);
const pct = (n: number) => `${Math.round(n * 100)}%`;
const loggedDays = (doc: Doc, p: Period, today: string) => rangeOf(p.from, p.to < today ? p.to : today).filter((d) => doc.days[d]);

/** The finished day with the most points. */
export function bestDay(doc: Doc, p: Period, today: string): { date: string; score: number } | null {
  const all = loggedDays(doc, p, addDays(today, -1)).map((date) => ({ date, score: dayScore(doc, date) }));
  return all.length ? all.reduce((a, b) => (b.score > a.score ? b : a)) : null;
}

/** What went well, in plain sentences made only from what was logged. */
export function wentWell(doc: Doc, p: Period, today: string, r: Review): string[] {
  const out: string[] = [], days = loggedDays(doc, p, today), done = days.filter((d) => d < today);
  const best = bestDay(doc, p, today);
  if (best && best.score > 0) out.push(`Your best day was ${fmt(best.date, { weekday: 'long', day: 'numeric', month: 'long' })}, with ${whole(best.score)} points.`);
  const strong = done.filter((d) => dayScore(doc, d) >= 70).length;
  if (strong) out.push(`${strong} of ${some(r.days, 'day')} reached 70 points or more.`);
  if (r.never.length) out.push(`You never missed ${list(r.never)}.`);
  else if (r.strong.length) out.push(`Strongest: ${list(r.strong.map((h) => `${h.name} (${pct(h.share)})`))}.`);
  for (const h of r.better) out.push(`${h.name} went up, from ${pct(h.before!)} to ${pct(h.share)}.`);
  const sum = (k: 'cfa' | 'exam' | 'calls') => days.reduce((n, d) => n + (Number(doc.days[d][k]) || 0), 0);
  const did = [sum('cfa') + sum('exam') >= 0.5 && `studied for ${some(sum('cfa') + sum('exam'), 'hour')}`, sum('calls') > 0 && `made ${some(sum('calls'), 'cold call')}`].filter((x): x is string => !!x);
  if (did.length) out.push(`You ${list(did)}.`);
  const made = piecesBetween(doc, p.from, p.to).length;
  if (made) out.push(`You published ${some(made, 'piece')} of content.`);
  const books = Object.keys(doc.books ?? {}).filter((id) => {
    const then = reading(doc, id, p.from), end = reading(doc, id, p.to < today ? p.to : today);
    return then.left + then.today > 0 && end.left === 0;
  });
  if (books.length) out.push(`You finished ${list(books.map((id) => doc.books![id].title))}.`);
  const money = incomeIn(doc, p.from, p.to, today).received;
  if (money) out.push(`₹${whole(money)} came in from your work.`);
  const was = standing(doc, addDays(p.from, -1)), now = standing(doc, p.to);
  for (const m of MEASURES) {
    const a = was[m.id], b = now[m.id];
    if (a && b && b.date >= p.from && (rate(doc, m, b.value) ?? 0) > (rate(doc, m, a.value) ?? 0)) out.push(`${m.name} went from ${a.value} to ${b.value} ${m.unit}.`);
  }
  return out;
}

export type Note = { date: string; text: string };
/** Everything written in the diary in this period, oldest first, one list for each diary question. */
export function diaryNotes(doc: Doc, p: Period, part: string): Note[] {
  return rangeOf(p.from, p.to).flatMap((date) => { const text = doc.days[date]?.diary?.[part]; return text ? [{ date, text }] : []; });
}

export type PastReview = { p: Period; score: number; change: number | null };
/** Every finished week or month that has a score, newest first. */
export function pastReviews(doc: Doc, periods: Period[], today: string): PastReview[] {
  const scored = periods.filter((p) => p.to < today).map((p) => ({ p, score: periodScore(doc, p, today).score })).filter((x): x is { p: Period; score: number } => x.score !== null);
  return scored.map((x, i) => ({ ...x, change: i ? x.score - scored[i - 1].score : null })).reverse();
}

/** The monthly review opens on the 29th, or on the last day of a shorter month, and is offered for two more days after the month ends. */
export function monthReviewDue(today: string, month: (d: string) => Period): Period | null {
  const now = month(today), day = Number(today.slice(8));
  if (day >= 29 || today === now.to) return now;
  return day <= 2 ? month(addDays(now.from, -1)) : null;
}
