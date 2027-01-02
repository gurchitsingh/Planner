import { addDays, rangeOf, weekday, type Period } from './dates.ts';
import { contentBonus, type Piece } from './content.ts';
import { readingBonus, screenCost, waterTotal, WATER_GOAL_ML, type Book } from './extras.ts';
import type { Event } from './events.ts';
import type { Food } from './food.ts';
import { goalsOn, type Job } from './money.ts';
import { splitFor, type Split } from './gym.ts';

export type TaskId =
  | 'wake' | 'paath' | 'cfa' | 'modelling' | 'exam' | 'app' | 'calls'
  | 'water' | 'diaryDone' | 'gurudwara' | 'gym' | 'steps' | 'sleep' | 'rehras' | 'naam' | 'nightpaath';
export type Span = { name: string; from: string; to: string };
export type Settings = {
  startDate: string;
  wakeTime: string;
  points: Record<'wake' | 'paath' | 'cfa' | 'app' | 'calls' | 'gym' | 'steps' | 'sleep' | 'rehras' | 'naam' | 'nightpaath', number>;
  cfaHours: number; cfaLongHours: number; longDays: number[];
  examHours: number;
  callTarget: number; callBonusAt: number; callBonusPoints: number;
  contentPoints: number; contentMorePoints: number;
  screenLow: number; screenHigh: number; readPages: number; readPoints: number;
  stepTarget: number; sleepTarget: number; naamTarget: number;
  /** Year of birth and grams of protein a day, for the food targets. */
  born: number; protein: number;
  exams: Record<string, Span>;
  appMonths: string[];
  cfaExamDate: string;
};
export type DayLog = Partial<Record<Exclude<TaskId, 'water'>, boolean | number | string>> & { water?: Record<string, number>; media?: Record<string, { kind: "X" | "Podcast"; title: string; minutes: number; duration?: number }>; parts?: Record<string, boolean>; screen?: number; read?: Record<string, number>; diary?: Record<string, string>; answers?: Record<string, string>; focus?: Record<string, number> };
export type Goal = { name: string; start: number; current: number; target: number; unit: string; hint: string };
export type Topic = { name: string; order: number; stage: number };
export const STAGES = ['Not started', 'Studied', 'Revised', 'Exam-ready'];
/** `at` is when it was saved, in milliseconds. */
export type Thought = { text: string; at: number };
export type FitnessLog = Record<string, number>;
export type Doc = {
  days: Record<string, DayLog>;
  settings: Record<string, Settings>; // keyed by the date each version starts, so old scores never move
  goals: Record<string, Goal>;
  fitness: Record<string, FitnessLog>;
  scales: Record<string, { one: number; ten: number }>;
  topics?: Record<string, Topic>;
  reviews?: Record<string, { fix?: string; good?: string }>; // keyed by the reviewed week or month
  books?: Record<string, Book>;
  money?: Record<string, Job>;
  thoughts?: Record<string, Thought>;
  content?: Record<string, Piece>;
  events?: Record<string, Event>;
  importedJanuarySchedule?: boolean;
  food?: Record<string, Food>; // keyed by date
  gym?: { weeks?: Record<string, Record<string, Split>>; moves?: Record<string, string> };
  saves?: { month: string; n: number }; // counted by the server, to stay inside the free storage plan
};

export const PAATH_PARTS: [string, string][] = [
  ['meditation', '15 minutes of meditation'],
  ['hanuman', '3 Hanuman Chalisa'],
  ['japji', 'Japji Sahib'],
  ['jaap', 'Jaap Sahib'],
  ['tavprasad', 'Tav Prasad Savaiye'],
  ['chaupai', 'Chaupai Sahib'],
  ['anand', 'Anand Sahib'],
];

export const defaultSettings: Settings = {
  startDate: '2027-01-01',
  wakeTime: '04:00',
  points: { wake: 5, paath: 10, cfa: 20, app: 15, calls: 10, gym: 10, steps: 10, sleep: 7, rehras: 5, naam: 5, nightpaath: 3 },
  cfaHours: 2.5, cfaLongHours: 5, longDays: [6, 0],
  examHours: 5,
  callTarget: 15, callBonusAt: 20, callBonusPoints: 2,
  contentPoints: 5, contentMorePoints: 2,
  screenLow: 2, screenHigh: 3, readPages: 10, readPoints: 3,
  stepTarget: 10000, sleepTarget: 7, naamTarget: 1000, born: 2007, protein: 100,
  exams: {
    sem3: { name: 'Semester 3 exams', from: '2026-12-27', to: '2027-01-22' },
    sem4: { name: 'Semester 4 end-terms', from: '2027-05-24', to: '2027-06-05' },
  },
  appMonths: ['2027-02', '2027-03', '2027-04', '2027-09', '2027-10', '2027-11'],
  cfaExamDate: '2027-08-22',
};

export function seedDoc(): Doc {
  // College dates from the academic calendar. The August one is tentative there too.
  const events: Doc['events'] = {
    midterms: { title: 'Semester 4 mid-terms', date: '2027-03-15', to: '2027-03-18' },
    practicals: { title: 'Semester 4 practicals', date: '2027-05-04', to: '2027-05-19' },
    results: { title: 'Semester 4 results', date: '2027-06-19' },
    sem5: { title: 'Semester 5 starts (tentative)', date: '2027-08-02' },
  };
  for (const d of ['06', '08', '11', '13', '18', '20', '22']) events['sem3-' + d] = { title: 'Semester 3 end-term exam', date: `2027-01-${d}` };
  return {
    days: {}, settings: { '0000-00-00': defaultSettings },
    goals: {
      cfa: { name: 'Clear CFA Level 1', start: 0, current: 0, target: 100, unit: '%', hint: 'How ready you are. Set it to 100 when you pass.' },
      cgpa: { name: 'CGPA', start: 7.6, current: 7.6, target: 8.5, unit: '', hint: 'Your overall CGPA after each result. You started at 7.6.' },
      income: { name: 'Monthly business income', start: 0, current: 0, target: 100000, unit: '₹', hint: 'What the business earned in its latest month.' },
      internships: { name: 'Internships', start: 0, current: 0, target: 2, unit: '', hint: 'Internships completed this year.' },
    },
    fitness: {}, scales: {}, events,
  };
}

export function settingsFor(doc: Doc, date: string): Settings {
  const key = Object.keys(doc.settings).filter((k) => k <= date).sort().pop();
  return key ? { ...defaultSettings, ...doc.settings[key] } : defaultSettings;
}

export type Task = {
  id: TaskId; name: string; points: number; group: 'morning' | 'free' | 'allday' | 'evening' | 'night';
  kind: 'tick' | 'amount' | 'parts' | 'gym';
  target?: number; step?: number; unit?: string; hint?: string;
  ask?: { id: string; text: string }; // the question for the day
};
export type DayPlan = { mode: string; exam: boolean; tasks: Task[]; total: number };

export function planFor(doc: Doc, date: string): DayPlan {
  const s = settingsFor(doc, date);
  const p = s.points;
  const exam = Object.values(s.exams).find((e) => date >= e.from && date <= e.to);
  const afterCfa = date > s.cfaExamDate;
  const appMonth = s.appMonths.includes(date.slice(0, 7));
  const long = s.longDays.includes(weekday(date));
  const tasks: Task[] = [
    { id: 'wake', name: 'Wake at Amrit Vela', points: p.wake, group: 'morning', kind: 'tick', hint: `By ${s.wakeTime}` },
    { id: 'sleep', name: 'Sleep', points: p.sleep, group: 'morning', kind: 'amount', target: s.sleepTarget, step: 0.5, unit: 'hours', hint: '6 hours is the minimum' },
    { id: 'paath', name: 'Morning meditation and paath', points: p.paath, group: 'morning', kind: 'parts' },
  ];
  if (date >= '2027-01-01' && date <= '2027-01-04') tasks.push({ id: 'gurudwara', name: 'Gurudwara', points: p.gym, group: 'morning', kind: 'tick' });
  else if (date < '2027-01-01' || date > '2027-01-07') tasks.push({ id: 'gym', name: 'Gym', points: p.gym, group: 'morning', kind: 'gym' });
  if (exam) {
    tasks.push({ id: 'exam', name: 'Exam study', points: p.cfa + p.app + p.calls, group: 'free', kind: 'amount', target: s.examHours, step: 0.5, unit: 'hours' });
  } else {
    tasks.push({
      id: afterCfa ? 'modelling' : 'cfa', name: afterCfa ? 'Financial modelling' : 'CFA study',
      points: p.cfa + (appMonth ? 0 : p.app), group: 'free', kind: 'amount',
      target: long ? s.cfaLongHours : s.cfaHours, step: 0.5, unit: 'hours',
      ask: afterCfa ? { id: 'modelling', text: 'What am I studying for financial modelling today?' } : { id: 'cfa', text: 'What am I studying for CFA today?' },
    });
    if (appMonth) tasks.push({
      id: 'app', name: 'App building', points: p.app, group: 'free', kind: 'tick',
      ask: { id: 'app', text: 'What am I building or marketing today?' },
    });
    tasks.push({
      id: 'calls', name: 'Cold calls', points: p.calls, group: 'free', kind: 'amount', target: s.callTarget, step: 1, unit: 'calls',
      hint: `${s.callBonusAt} calls adds ${s.callBonusPoints} bonus points`,
    });
  }
  tasks.push(
    { id: 'steps', name: '10K steps', points: p.steps, group: 'allday', kind: 'amount', target: s.stepTarget, step: 1000, unit: 'steps', hint: 'Half of them in the morning' },
    { id: 'naam', name: 'Waheguru naam jap', points: p.naam, group: 'allday', kind: 'amount', target: s.naamTarget, step: 100, unit: 'jap' },
    { id: 'rehras', name: 'Rehras Sahib', points: p.rehras, group: 'evening', kind: 'tick' },
    { id: 'nightpaath', name: 'Night paath', points: p.nightpaath, group: 'night', kind: 'tick' },
  );
  if (date >= '2027-01-05' && date <= '2027-01-07') {
    const weight = tasks.reduce((n, t) => n + t.points, 0);
    let cumulative = 0, allocated = 0;
    for (const task of tasks) {
      cumulative += weight ? task.points / weight : 1 / tasks.length;
      const next = Math.round(cumulative * p.gym);
      task.points += next - allocated;
      allocated = next;
    }
  }
  if (date >= '2027-01-02') {
    const sum = tasks.reduce((n, t) => n + t.points, 0);
    if (sum > 0) {
      let cumulative = 0, allocated = 0;
      for (const task of tasks) {
        cumulative += task.points / sum;
        const next = Math.round(cumulative * 93);
        task.points = next - allocated;
        allocated = next;
      }
      tasks.push({ id: 'water', name: 'Water intake', points: 5, group: 'allday', kind: 'tick' });
      tasks.push({ id: 'diaryDone', name: 'Diary', points: 2, group: 'night', kind: 'tick' });
    }
  }
  if (date >= '2027-01-02') {
    const fixed: Partial<Record<TaskId, number>> = { sleep: 7, paath: 10, steps: 10, exam: 40, cfa: 40, modelling: 40, rehras: 3, water: 5, diaryDone: 2 };
    const rest = tasks.filter(t => fixed[t.id] === undefined);
    const available = 100 - tasks.reduce((n, t) => n + (fixed[t.id] ?? 0), 0);
    const weight = rest.reduce((n, t) => n + t.points, 0);
    let cumulative = 0, allocated = 0;
    for (const task of tasks) {
      if (fixed[task.id] !== undefined) task.points = fixed[task.id]!;
      else {
        cumulative += weight ? task.points / weight : 1 / rest.length;
        const next = Math.round(cumulative * available);
        task.points = next - allocated;
        allocated = next;
      }
    }
  }
  const mode = exam ? exam.name : afterCfa ? 'Financial modelling' : appMonth ? 'CFA and app month' : 'CFA focus';
  return { mode, exam: !!exam, tasks, total: tasks.reduce((n, t) => n + t.points, 0) };
}


export function taskFraction(doc: Doc, date: string, t: Task): number {
  const log = doc.days[date];
  if (!log) return 0;
  if (t.kind === 'parts') return PAATH_PARTS.filter(([id]) => log.parts?.[id]).length / PAATH_PARTS.length;
  if (t.id === 'water') return Math.min(waterTotal(doc, date) / WATER_GOAL_ML, 1);
  if (t.id === 'diaryDone') return Object.values(log.diary ?? {}).some(text => typeof text === 'string' && text.trim()) ? 1 : 0;
  const v = log[t.id as Exclude<TaskId, 'water'>];
  if (t.kind === 'gym') return v === 'done' || (splitFor(doc, date) === 'rest' && Object.keys(doc.days[date] ?? {}).length > 0) ? 1 : 0; // a rest day in the gym plan counts by itself, unless nothing at all was done that day
  if (t.kind === 'amount') return t.target ? Math.min(Math.max(Number(v) || 0, 0) / t.target, 1) : 0;
  return v === true ? 1 : 0;
}

/** Points earned out of 100, before screen time. Scaled, so it stays out of 100 even if the points no longer add up to 100. */
export function baseScore(doc: Doc, date: string): number {
  const plan = planFor(doc, date);
  const s = settingsFor(doc, date);
  const extra = contentBonus(doc, date) + readingBonus(doc, date);
  if (!plan.total || (!doc.days[date] && !extra)) return 0;
  let earned = extra + plan.tasks.reduce((n, t) => n + t.points * taskFraction(doc, date, t), 0);
  if (plan.tasks.some((t) => t.id === 'calls') && Number(doc.days[date]?.calls) >= s.callBonusAt) earned += s.callBonusPoints;
  return Math.min(100, (earned / plan.total) * 100);
}

/** Day score out of 100. Screen time comes off last, so a full day with too much of it ends below 100. */
export function dayScore(doc: Doc, date: string): number {
  const earned = baseScore(doc, date);
  return Math.max(0, earned - screenCost(doc, date, earned));
}

export const goalFraction = (g: Goal) =>
  g.target === g.start ? 0 : Math.min(Math.max((g.current - g.start) / (g.target - g.start), 0), 1);

export type PeriodScore = { score: number | null; average: number | null; goals: number | null; days: number };

/** Finished days only: today joins the average tomorrow. A day with nothing logged counts as zero. */
export function periodScore(doc: Doc, p: Period, today: string): PeriodScore {
  const start = settingsFor(doc, today).startDate;
  const from = p.from > start ? p.from : start;
  const last = addDays(today, -1);
  const to = p.to < last ? p.to : last;
  const days = from <= to ? rangeOf(from, to) : [];
  const average = days.length ? days.reduce((n, d) => n + dayScore(doc, d), 0) / days.length : null;
  if (p.type !== 'year') return { score: average, average, goals: null, days: days.length };
  const list = Object.values(goalsOn(doc, today));
  const goals = list.length ? (list.reduce((n, g) => n + goalFraction(g), 0) / list.length) * 100 : 0;
  return { score: average === null ? null : 0.4 * average + 0.6 * goals, average, goals, days: days.length };
}

// Fitness: "one" scores 1 out of 10 and "ten" scores 10. General adult starting scales, editable in the app.
export type Measure = { id: string; name: string; unit: string; one?: number; ten?: number };
export const MEASURES: Measure[] = [
  { id: 'pullups', name: 'Pull-ups in one set', unit: 'reps', one: 0, ten: 18 },
  { id: 'pushups', name: 'Push-ups in one set', unit: 'reps', one: 0, ten: 50 },
  { id: 'plank', name: 'Plank', unit: 'seconds', one: 0, ten: 240 },
  { id: 'run', name: 'Run without stopping', unit: 'minutes', one: 0, ten: 60 },
  { id: 'walk', name: 'Brisk walk without a break', unit: 'minutes', one: 0, ten: 120 },
  { id: 'fivek', name: '5 km time', unit: 'minutes', one: 45, ten: 22 },
  { id: 'resting', name: 'Resting heart rate', unit: 'bpm', one: 95, ten: 50 },
  { id: 'physique', name: 'Physique from photos', unit: 'out of 10', one: 1, ten: 10 },
  { id: 'weight', name: 'Weight', unit: 'kg' },
  { id: 'height', name: 'Height', unit: 'cm' },
  { id: 'waist', name: 'Waist', unit: 'cm' },
  { id: 'chest', name: 'Chest', unit: 'cm' },
  { id: 'arm', name: 'Upper arm', unit: 'cm' },
];
export function rate(doc: Doc, m: Measure, value: number): number | null {
  const s = doc.scales[m.id] ?? { one: m.one, ten: m.ten };
  if (s.one === undefined || s.ten === undefined || s.one === s.ten) return null;
  return Math.min(10, Math.max(1, 1 + (9 * (value - s.one)) / (s.ten - s.one)));
}
export function latest(doc: Doc, id: string): { date: string; value: number } | null {
  const date = Object.keys(doc.fitness).filter((d) => doc.fitness[d][id] !== undefined).sort().pop();
  return date ? { date, value: doc.fitness[date][id] } : null;
}
export function fitnessRating(doc: Doc): number | null {
  const r = MEASURES.map((m) => { const l = latest(doc, m.id); return l && rate(doc, m, l.value); }).filter((x): x is number => x !== null);
  return r.length ? r.reduce((a, b) => a + b, 0) / r.length : null;
}
