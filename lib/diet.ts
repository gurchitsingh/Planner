import { addDays, rangeOf, type Period } from './dates.ts';
import { NUTRIENTS } from './food.ts';
import { settingsFor, type Doc } from './plan.ts';

/** Hours of sleep to aim for. The daily score has its own, lower, sleep goal in Settings. */
export const SLEEP_GOAL = 8;
const BORN = 2007;
/** Grams a day, as chosen. Carbs take up whatever calories are left. */
const PROTEIN = 100;

export type Aimed = { id: string; value: number; limit?: boolean };
export type Targets = { weight: number; height: number; goalWeight: number; aims: Aimed[] };
const round = (n: number, step: number) => Math.round(n / step) * step;

const lastMeasure = (doc: Doc, id: string, on: string) => {
  const days = Object.keys(doc.fitness).filter((d) => doc.fitness[d][id] !== undefined).sort();
  const d = days.filter((x) => x <= on).pop() ?? days[0];
  return d === undefined ? null : doc.fitness[d][id];
};

/* ICMR-NIN 2020 allowances for an active man. Omega-3 is the US adequate intake. */
const MICRO_AIMS: Aimed[] = [
  ['fibre', 35], ['sugar', 25, 1], ['satfat', 22, 1], ['transfat', 2, 1], ['omega3', 1.6], ['cholesterol', 300, 1], ['sodium', 2000, 1], ['potassium', 3500], ['calcium', 1000], ['iron', 19],
  ['magnesium', 440], ['zinc', 17], ['phosphorus', 1000], ['selenium', 40], ['vita', 1000], ['vitb1', 1.8], ['vitb2', 2.5], ['vitb3', 18], ['vitb6', 2.4], ['folate', 300], ['vitb12', 2.2], ['vitc', 80], ['vitd', 15], ['vite', 10], ['vitk', 55],
].map(([id, value, limit]) => ({ id: String(id), value: Number(value), limit: !!limit }));

/**
 * Daily targets for a man, from the weight and height last logged by that day.
 * Calories: Mifflin-St Jeor, times 1.55 for five gym days and 10K steps, less 700 while above a healthy weight.
 * The healthy weight is a BMI of 22.9, the upper limit used for Asian Indians.
 */
export function targetsFor(doc: Doc, date: string): Targets | null {
  const weight = lastMeasure(doc, 'weight', date), height = lastMeasure(doc, 'height', date);
  if (!weight || !height) return null;
  const age = Number(date.slice(0, 4)) - BORN, goalWeight = Math.floor(22.9 * (height / 100) ** 2);
  const burnt = (10 * weight + 6.25 * height - 5 * age + 5) * 1.55;
  const kcal = round(weight > goalWeight ? Math.max(1800, burnt - 700) : burnt, 50);
  const protein = PROTEIN, fat = round((kcal * 0.27) / 9, 5), carbs = round((kcal - 4 * protein - 9 * fat) / 4, 10);
  return { weight, height, goalWeight, aims: [{ id: 'kcal', value: kcal }, { id: 'protein', value: protein }, { id: 'carbs', value: carbs }, { id: 'fat', value: fat }, ...MICRO_AIMS] };
}

/** How close one day's amount came, from 0 to 1. Calories, carbs and fat count against you both ways. */
export function closeness(a: Aimed, eaten: number): number {
  if (a.limit) return eaten <= a.value ? 1 : a.value / eaten;
  if (a.id === 'kcal' || a.id === 'carbs' || a.id === 'fat') return Math.max(0, 1 - Math.abs(eaten - a.value) / a.value);
  return Math.min(1, eaten / a.value);
}

export type Met = { id: string; name: string; unit: string; average: number; target: number; limit: boolean; days: number; mark: number };
/** What was eaten and slept in a period against the targets, over the finished days that have something logged. */
export function dietFor(doc: Doc, p: Period, today: string): { score: number | null; logged: number; of: number; rows: Met[] } {
  const start = settingsFor(doc, today).startDate, from = p.from > start ? p.from : start, last = addDays(today, -1), to = p.to < last ? p.to : last;
  const days = from > to ? [] : rangeOf(from, to);
  const sums = new Map<string, { eaten: number; target: number; close: number; days: number; a: Aimed }>();
  const add = (a: Aimed, eaten: number) => {
    const s = sums.get(a.id) ?? { eaten: 0, target: 0, close: 0, days: 0, a };
    sums.set(a.id, { a, eaten: s.eaten + eaten, target: s.target + a.value, close: s.close + closeness(a, eaten), days: s.days + 1 });
  };
  let logged = 0;
  for (const d of days) {
    const food = doc.food?.[d], t = food && targetsFor(doc, d);
    if (food && t) { logged++; for (const a of t.aims) if (food[a.id] !== undefined) add(a, food[a.id]); }
    const slept = Number(doc.days[d]?.sleep) || 0;
    if (slept > 0) add({ id: 'sleep', value: SLEEP_GOAL }, slept);
  }
  const names = new Map<string, { name: string; unit: string }>([...NUTRIENTS.map((n) => [n.id, n] as const), ['sleep', { name: 'Sleep', unit: 'h' }]]);
  const rows = [...names].flatMap(([id, n]) => {
    const s = sums.get(id);
    return s ? [{ id, name: n.name, unit: n.unit, average: s.eaten / s.days, target: s.target / s.days, limit: !!s.a.limit, days: s.days, mark: (s.close / s.days) * 100 }] : [];
  });
  const main = rows.filter((r) => ['kcal', 'protein', 'carbs', 'fat', 'sleep'].includes(r.id));
  return { score: main.length ? main.reduce((n, r) => n + r.mark, 0) / main.length : null, logged, of: days.length, rows };
}
