import { addDays, periodOf, rangeOf, shiftPeriod, weekday, type Period } from './dates.ts';
import { dayScore, planFor, settingsFor, taskFraction, type Doc, type Task, type TaskId } from './plan.ts';

export type Habit = { id: TaskId; name: string; share: number; before: number | null; lostPerDay: number; future: string };
export type Review = { days: number; average: number; before: number | null; strong: Habit[]; never: string[]; fix: Habit[]; better: Habit[]; worse: Habit[]; avoid: string[] };

const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
const whole = (n: number) => Math.round(n).toLocaleString('en-IN');
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
const taskOn = (doc: Doc, d: string, id: TaskId) => planFor(doc, d).tasks.find((t) => t.id === id);
function shareOf(doc: Doc, list: string[], id: TaskId): number | null {
  const x = list.flatMap((d) => { const t = taskOn(doc, d, id); return t ? [taskFraction(doc, d, t)] : []; });
  return x.length ? mean(x) : null;
}

/** What the same week, repeated, adds up to. Plain arithmetic on the plan, not a prediction. */
function future(doc: Doc, t: Task, share: number, today: string): string {
  const s = settingsFor(doc, today);
  const plannedUntil = (end: string) => {
    let n = 0;
    for (const d of today <= end ? rangeOf(today, end) : []) n += taskOn(doc, d, t.id)?.target ?? 0;
    return n;
  };
  if (t.id === 'cfa' && today <= s.cfaExamDate) {
    const n = plannedUntil(s.cfaExamDate);
    return `you reach the CFA exam with about ${whole(n * share)} of the ${whole(n)} study hours planned from here.`;
  }
  if (t.id === 'calls') return `you make about ${whole(plannedUntil(`${today.slice(0, 4)}-12-31`) * (1 - share))} fewer calls by the end of the year than you planned.`;
  if (t.id === 'exam') {
    const end = Object.values(s.exams).find((e) => today >= e.from && today <= e.to)?.to;
    if (end) { const n = plannedUntil(end); return `you finish these exams with about ${whole(n * share)} of the ${whole(n)} study hours planned from here.`; }
  }
  if (t.kind === 'amount') return `you fall about ${whole(t.target! * (1 - share) * 30)} ${t.unit} short over the next 30 days.`;
  return `you miss about ${whole((1 - share) * 30)} of the next 30 days.`;
}

/** A week is compared with the four weeks before it, a month with the month before it. A past review reads the same whenever it is opened. */
export function reviewPeriod(doc: Doc, p: Period, now: string): Review | null {
  const today = now > p.to ? addDays(p.to, 1) : now;
  const start = settingsFor(doc, today).startDate;
  const finished = (from: string, to: string) => {
    const a = from > start ? from : start, last = addDays(today, -1), b = to < last ? to : last;
    return a <= b ? rangeOf(a, b) : [];
  };
  const week = finished(p.from, p.to);
  if (!week.length) return null;
  const earlier = finished(p.type === 'month' ? shiftPeriod(p, -1).from : addDays(p.from, -28), addDays(p.from, -1));

  const seen = new Map<TaskId, Task>();
  for (const d of week) for (const t of planFor(doc, d).tasks) seen.set(t.id, t);
  const habits: Habit[] = [...seen.values()].map((t) => {
    const share = shareOf(doc, week, t.id)!;
    const comparable = earlier.filter((d) => taskOn(doc, d, t.id));
    const lost = week.reduce((n, d) => { const x = taskOn(doc, d, t.id); return n + (x ? x.points * (1 - taskFraction(doc, d, x)) : 0); }, 0);
    return { id: t.id, name: t.name, share, before: comparable.length >= 3 ? shareOf(doc, comparable, t.id) : null, lostPerDay: lost / week.length, future: future(doc, t, share, today) };
  });
  const moved = (h: Habit) => (h.before === null ? 0 : h.share - h.before);

  // Patterns over up to five weeks: how the rest of the day went when one habit slipped.
  const span = [...earlier, ...week].filter((d) => doc.days[d]);
  const rest = (d: string, id: TaskId) => { const t = taskOn(doc, d, id); return dayScore(doc, d) - (t ? t.points * taskFraction(doc, d, t) : 0); };
  const slips: [TaskId, string, (d: string) => boolean][] = [
    ['sleep', 'you slept under 6 hours', (d) => Number(doc.days[d].sleep) > 0 && Number(doc.days[d].sleep) < 6],
    ['wake', 'you missed your wake-up time', (d) => !doc.days[d].wake],
    ['paath', 'you did less than half of your morning paath', (d) => { const t = taskOn(doc, d, 'paath'); return !!t && taskFraction(doc, d, t) < 0.5; }],
    ['gym', 'you skipped the gym without a planned rest', (d) => { const t = taskOn(doc, d, 'gym'); return !!t && taskFraction(doc, d, t) < 1; }],
  ];
  const found: [number, string][] = [];
  for (const [id, words, test] of slips) {
    const bad = span.filter(test), good = span.filter((d) => !test(d));
    if (bad.length < 3 || good.length < 3) continue;
    const gap = mean(good.map((d) => rest(d, id))) - mean(bad.map((d) => rest(d, id)));
    if (gap >= 5) found.push([gap, `When ${words}, the rest of your day scored ${whole(gap)} points lower (${days(bad.length)} against ${good.length}).`]);
  }
  const off = span.filter((d) => [0, 6].includes(weekday(d))), on = span.filter((d) => ![0, 6].includes(weekday(d)));
  if (off.length >= 2 && on.length >= 3) {
    const gap = mean(on.map((d) => dayScore(doc, d))) - mean(off.map((d) => dayScore(doc, d)));
    if (Math.abs(gap) >= 5) found.push([Math.abs(gap), `Your ${gap > 0 ? 'weekends' : 'weekdays'} score ${whole(Math.abs(gap))} points lower than your ${gap > 0 ? 'weekdays' : 'weekends'}.`]);
  }
  return {
    days: week.length, average: mean(week.map((d) => dayScore(doc, d))),
    before: earlier.length >= 3 ? mean(earlier.map((d) => dayScore(doc, d))) : null,
    strong: habits.filter((h) => h.share >= 0.8).sort((a, b) => b.share - a.share).slice(0, 3),
    never: habits.filter((h) => h.share > 0.999).map((h) => h.name),
    fix: habits.filter((h) => h.share < 0.8 && h.lostPerDay > 0).sort((a, b) => b.lostPerDay - a.lostPerDay).slice(0, 3),
    better: habits.filter((h) => moved(h) >= 0.15), worse: habits.filter((h) => moved(h) <= -0.15),
    avoid: found.sort((a, b) => b[0] - a[0]).slice(0, 3).map((x) => x[1]),
  };
}
export const reviewWeek = (doc: Doc, monday: string, today: string) => reviewPeriod(doc, periodOf('week', monday), today);
