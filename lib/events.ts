import { settingsFor, type Doc } from './plan.ts';

export type Event = { title: string; date: string; to?: string; time?: string; place?: string };
export type Listed = Event & { id: string; own: boolean };

/** Your appointments, plus the exam dates already in the plan. */
export function allEvents(doc: Doc, today: string): Listed[] {
  const s = settingsFor(doc, today);
  const list: Listed[] = [
    ...Object.entries(doc.events ?? {}).map(([id, e]) => ({ ...e, id, own: true })),
    ...Object.entries(s.exams).filter(([id, e]) =>
      !(doc.importedJanuarySchedule && id === 'sem3' && e.name === 'Semester 3 exams' && e.to === '2027-01-22')
    ).map(([id, e]) => ({ id: 'exam-' + id, title: e.name, date: e.from, to: e.to, own: false })),
    { id: 'cfa-exam', title: 'CFA Level 1 exam', date: s.cfaExamDate, own: false },
  ];
  return list.sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')));
}
const end = (e: Event) => e.to ?? e.date;
export const eventsOn = (list: Listed[], d: string) => list.filter((e) => e.date <= d && end(e) >= d);
export function comingUp(list: Listed[], today: string) {
  const current = eventsOn(list, today);
  return current.length ? current : upcoming(list, today, 2);
}
/** Next ones first. Something already running counts from today. */
export const upcoming = (list: Listed[], today: string, n: number) =>
  list.filter((e) => end(e) >= today)
    .sort((a, b) => (a.date < today ? today : a.date).localeCompare(b.date < today ? today : b.date)).slice(0, n);
