import { addDays } from './dates.ts';
import { settingsFor, type Doc } from './plan.ts';

/** Points lost for hours over the day's limit. Straight lines between the steps Gurchit set, and never more than the last one. */
const STEPS = [[0, 0], [0.5, 0.5], [1, 1], [2, 3], [3, 10]];
/** The free limit grows with the day: the low one when nothing is done, the high one at a full score. */
export function screenLimit(doc: Doc, date: string, earned: number): number {
  const s = settingsFor(doc, date);
  return s.screenLow + (s.screenHigh - s.screenLow) * Math.min(1, Math.max(0, earned / 100));
}
export function screenCost(doc: Doc, date: string, earned: number): number {
  const over = (doc.days[date]?.screen ?? 0) - screenLimit(doc, date, earned);
  if (over <= 0) return 0;
  const i = STEPS.findIndex(([h]) => over <= h);
  if (i < 0) return STEPS[STEPS.length - 1][1];
  const [h0, c0] = STEPS[i - 1], [h1, c1] = STEPS[i];
  return c0 + ((over - h0) / (h1 - h0)) * (c1 - c0);
}

export type Book = { title: string; pages: number; added: string };
export type Reading = Book & { id: string; before: number; today: number; left: number; perDay: number; goal: number; ends: string };
const pagesBefore = (doc: Doc, id: string, date: string) =>
  Object.entries(doc.days).reduce((n, [d, log]) => n + (d < date ? log.read?.[id] ?? 0 : 0), 0);

/** Splits the book evenly, at the most pages a day that the plan allows. */
export function reading(doc: Doc, id: string, date: string): Reading {
  const b = doc.books![id], most = Math.max(1, settingsFor(doc, date).readPages);
  const perDay = Math.ceil(b.pages / Math.ceil(b.pages / most));
  const before = Math.min(b.pages, pagesBefore(doc, id, date)), today = doc.days[date]?.read?.[id] ?? 0;
  const goal = Math.min(perDay, b.pages - before), left = Math.max(0, b.pages - before - today);
  const more = Math.ceil(left / perDay);
  return { ...b, id, before, today, left, perDay, goal, ends: addDays(date, today ? more : Math.max(0, more - 1)) };
}
/** The book for a day: one read that day, else the oldest one that is not finished. */
export function bookFor(doc: Doc, date: string): Reading | null {
  const all = Object.entries(doc.books ?? {}).sort((a, b) => (a[1].added + a[0]).localeCompare(b[1].added + b[0])).map(([id]) => reading(doc, id, date));
  return all.find((r) => r.today > 0) ?? all.find((r) => r.left > 0) ?? null;
}
/** Full bonus from 8 pages, or for the last few pages of a book. */
export function readingBonus(doc: Doc, date: string): number {
  if (Object.values(doc.days[date]?.media ?? {}).some(entry => entry.minutes > 0)) return settingsFor(doc, date).readPoints;
  if (!doc.days[date]?.read) return 0;
  const r = bookFor(doc, date);
  return r && r.goal > 0 ? settingsFor(doc, date).readPoints * Math.min(1, r.today / Math.min(8, r.goal)) : 0;
}

export const WATER_GOAL_ML = 3000;
export const waterTotal = (doc: Doc, date: string) => Object.values(doc.days[date]?.water ?? {}).reduce((sum, ml) => sum + ml, 0);
