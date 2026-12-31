import { addDays, mondayOf } from './dates.ts';
import { settingsFor, type Doc } from './plan.ts';

export type Piece = { date: string; title: string; kind: 'written' | 'video'; where: string; link?: string };
export const PLACES = ['X', 'Reddit', 'YouTube', 'Instagram', 'LinkedIn', 'Other'];
export type Published = Piece & { id: string };

/** Pieces published in the week that starts on this Monday, oldest first. */
export const piecesIn = (doc: Doc, monday: string): Published[] => piecesBetween(doc, monday, addDays(monday, 6));
export const piecesBetween = (doc: Doc, from: string, to: string): Published[] =>
  Object.entries(doc.content ?? {}).map(([id, c]) => ({ id, ...c })).filter((c) => c.date >= from && c.date <= to)
    .sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));

/** Bonus points for a day: the week's first piece counts most, the second and third a little, any more nothing. */
export function contentBonus(doc: Doc, date: string): number {
  if (!doc.content) return 0;
  const s = settingsFor(doc, date);
  return piecesIn(doc, mondayOf(date)).reduce((n, c, i) => n + (c.date !== date || i > 2 ? 0 : i ? s.contentMorePoints : s.contentPoints), 0);
}
/** Weeks in a row with at least one piece. This week counts once it has one, and does not break the run before it ends. */
export function contentWeeks(doc: Doc, today: string): { now: number; best: number } {
  let now = 0, best = 0;
  const last = mondayOf(today);
  for (let m = mondayOf(settingsFor(doc, today).startDate); m <= last; m = addDays(m, 7)) {
    if (piecesIn(doc, m).length) best = Math.max(best, ++now); else if (m !== last) now = 0;
  }
  return { now, best };
}
