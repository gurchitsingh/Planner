import { addDays, periodOf, rangeOf, shiftPeriod, weekday, type Period } from './dates.ts';
import { piecesBetween } from './content.ts';
import { splitFor } from './gym.ts';
import { planFor, settingsFor, taskFraction, type Doc, type Task } from './plan.ts';

/** One planned thing, added up over a period. `weight` is the points it was worth. */
type Sum = { id: string; name: string; unit: string; done: number; target: number; weight: number };
export type Aim = { id: string; name: string; unit: string; done: number; target: number; due: number; mark: number | null };
export type Ideal = { score: number | null; aims: Aim[]; running: boolean };

const amountOn = (doc: Doc, d: string, t: Task) => {
  if (t.kind !== 'amount') return t.kind === 'gym' ? Number(doc.days[d]?.gym === 'done') : taskFraction(doc, d, t);
  const n = Math.max(0, Number(doc.days[d]?.[t.id as Exclude<typeof t.id, 'water'>]) || 0);
  return t.id === 'sleep' ? Math.min(n, t.target!) : n; // a long night does not make up for a short one
};

/** Everything the plan asked for between two days, and what was done. A week asks for one piece of content, counted on its Sunday. */
function addUp(doc: Doc, from: string, to: string): Map<string, Sum> {
  const out = new Map<string, Sum>();
  if (from > to) return out;
  const add = (id: string, name: string, unit: string, done: number, target: number, weight: number) => {
    const s = out.get(id) ?? { id, name, unit, done: 0, target: 0, weight: 0 };
    out.set(id, { ...s, done: s.done + done, target: s.target + target, weight: s.weight + weight });
  };
  for (const d of rangeOf(from, to)) {
    for (const t of planFor(doc, d).tasks) {
      const planned = !(t.kind === 'gym' && splitFor(doc, d) === 'rest');
      add(t.id, t.name, t.kind === 'amount' ? t.unit! : 'days', amountOn(doc, d, t), planned ? t.target ?? 1 : 0, planned ? t.points : 0);
    }
    if (weekday(d) === 0) add('content', 'Content published', 'pieces', 0, 1, settingsFor(doc, d).contentPoints);
  }
  const c = out.get('content');
  if (c) c.done = piecesBetween(doc, from, to).length;
  return out;
}
const part = (s: Sum) => Math.min(1, s.done / s.target);

/** A period against its ideal, where everything planned is done. Only finished days are scored, and doing extra of one thing never makes up for another. */
export function idealFor(doc: Doc, p: Period, today: string): Ideal {
  const start = settingsFor(doc, today).startDate, from = p.from > start ? p.from : start, last = addDays(today, -1);
  const whole = addUp(doc, from, p.to), ended = addUp(doc, from, p.to < last ? p.to : last), now = addUp(doc, from, p.to < today ? p.to : today);
  const scored = [...ended.values()].filter((s) => s.target > 0 && s.weight > 0), weight = scored.reduce((n, s) => n + s.weight, 0);
  return {
    score: weight ? (scored.reduce((n, s) => n + s.weight * part(s), 0) / weight) * 100 : null,
    aims: [...whole.values()].filter((s) => s.target > 0).map((s) => {
      const e = ended.get(s.id);
      return { id: s.id, name: s.name, unit: s.unit, done: now.get(s.id)?.done ?? 0, target: s.target, due: (e?.target ?? 0) / s.target, mark: e && e.target > 0 ? part(e) * 100 : null };
    }),
    running: today >= from && today <= p.to,
  };
}

export type IdealMonth = { p: Period; score: number | null; running: boolean };
export const monthsOf = (doc: Doc, p: Period, today: string): IdealMonth[] => {
  const out: IdealMonth[] = [];
  for (let m = periodOf('month', p.from); m.from <= p.to; m = shiftPeriod(m, 1)) { const { score, running } = idealFor(doc, m, today); out.push({ p: m, score, running }); }
  return out;
};
/** The score of a month, or the average of the finished months in three or six months. */
export function idealScore(doc: Doc, p: Period, today: string): number | null {
  if (p.type === 'month') return idealFor(doc, p, today).score;
  const done = monthsOf(doc, p, today).filter((m) => m.p.to < today && m.score !== null);
  return done.length ? done.reduce((n, m) => n + m.score!, 0) / done.length : null;
}
/** Reports that came in with the end of last month, offered on Today for the first three days of the new one. */
export function reportsDue(doc: Doc, today: string): { p: Period; score: number }[] {
  if (Number(today.slice(8)) > 3) return [];
  const before = addDays(today.slice(0, 8) + '01', -1);
  return (['month', 'quarter', 'half'] as const).map((t) => periodOf(t, before)).filter((p) => p.to === before)
    .flatMap((p) => { const score = idealScore(doc, p, today); return score === null ? [] : [{ p, score }]; });
}
