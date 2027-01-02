import test from 'node:test';
import assert from 'node:assert/strict';
import { contentWeeks } from '../lib/content.ts';
import { dialMinutes, focusAt, fullTime, maxBreaks } from '../lib/focus.ts';
import { bookFor, reading, readingBonus } from '../lib/extras.ts';
import { allEvents, eventsOn, upcoming, comingUp } from '../lib/events.ts';
import { canRestart, goalsOn, incomeIn, paydays } from '../lib/money.ts';
import { monthUpdate, movesFor, splitFor, standing } from '../lib/gym.ts';
import { activity, dayStreak, habitStreak } from '../lib/activity.ts';
import { reviewPeriod, reviewWeek } from '../lib/review.ts';
import { diaryNotes, monthReviewDue, pastReviews, wentWell } from '../lib/highlights.ts';
import { PAATH_PARTS, dayScore, defaultSettings, goalFraction, periodScore, planFor, rate, seedDoc, MEASURES } from '../lib/plan.ts';
import { periodOf, shiftPeriod, rangeOf } from '../lib/dates.ts';
import { applyOps, validOps } from '../lib/ops.ts';

const near = (a: number | null, b: number) => assert.ok(a !== null && Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
const allParts = Object.fromEntries(PAATH_PARTS.map(([id]) => [id, true]));
const full = { water: { test: 3000 }, diary: { happened: 'Written' }, gurudwara: true, wake: true, parts: allParts, cfa: 5, modelling: 5, exam: 5, app: true, calls: 15, gym: 'done', steps: 10000, sleep: 7, rehras: true, naam: 1000, nightpaath: true };
const pts = (d: string) => Object.fromEntries(planFor(seedDoc(), d).tasks.map((t) => [t.id, t.points]));

test('every day of the year is worth exactly 100 points', () => {
  for (const d of rangeOf('2026-12-27', '2027-12-31')) assert.equal(planFor(seedDoc(), d).total, 100, d);
});
test('checklist follows the calendar', () => {
  assert.equal(pts('2027-01-10').exam, 40);
  assert.equal(pts('2027-01-10').calls, undefined);
  assert.equal(pts('2027-01-23').cfa, 40);
  assert.deepEqual([pts('2027-02-01').cfa, pts('2027-02-01').app], [40, 7]);
  assert.equal(pts('2027-05-30').exam, 40);
  assert.deepEqual([pts('2027-07-01').cfa, pts('2027-07-01').app], [40, undefined]);
  assert.deepEqual([pts('2027-08-23').modelling, pts('2027-08-23').cfa], [40, undefined]);
  assert.deepEqual([pts('2027-09-01').modelling, pts('2027-09-01').app], [40, 7]);
});
test('long study days ask for 5 hours', () => {
  const t = (d: string) => planFor(seedDoc(), d).tasks.find((x) => x.id === 'cfa')!.target;
  assert.equal(t('2027-02-06'), 5);
  assert.equal(t('2027-02-08'), 2.5);
});
test('partial credit, full marks and the bonus cap', () => {
  const doc = seedDoc();
  doc.days['2027-02-01'] = { calls: 9 };
  near(dayScore(doc, '2027-02-01'), 3);
  doc.days['2027-02-01'] = { sleep: 6 };
  near(dayScore(doc, '2027-02-01'), 6);
  doc.days['2027-02-01'] = { calls: 20 };
  near(dayScore(doc, '2027-02-01'), 7);
  doc.days['2027-02-01'] = { ...full, calls: 25 };
  near(dayScore(doc, '2027-02-01'), 100);
  doc.days['2027-02-01'] = { ...full, sleep: 12, steps: -5 };
  near(dayScore(doc, '2027-02-01'), 90);
});
test('a rest day in the gym plan counts by itself, a missed gym day does not', () => {
  const doc = seedDoc();
  for (const d of rangeOf('2027-02-01', '2027-02-07')) doc.days[d] = { wake: true };
  assert.deepEqual(rangeOf('2027-02-01', '2027-02-07').map((d) => Math.round(dayScore(doc, d))), [2, 2, 2, 2, 2, 7, 7]);
  delete doc.days['2027-02-06'];
  assert.equal(dayScore(doc, '2027-02-06'), 0);
});
test('period scores use finished days, count missed days', () => {
  const doc = seedDoc();
  doc.days['2027-02-01'] = full;
  doc.days['2027-02-03'] = full;
  const week = periodOf('week', '2027-02-03');
  near(periodScore(doc, week, '2027-02-03').score, 50);
  assert.equal(periodScore(doc, week, '2027-02-01').score, null);
  const feb = periodOf('month', '2027-02-03');
  near(periodScore(doc, feb, '2027-02-03').score, 50);
});
test('nothing before the start date is counted', () => {
  assert.equal(periodScore(seedDoc(), periodOf('week', '2026-12-30'), '2027-01-01').score, null);
});
test('year is 40% consistency and 15% for each goal', () => {
  const doc = seedDoc();
  doc.days['2027-01-01'] = full;
  const y = periodOf('year', '2027-01-02');
  near(periodScore(doc, y, '2027-01-02').score, 40);
  doc.goals.cfa.current = 100;
  near(periodScore(doc, y, '2027-01-02').score, 55);
  near(goalFraction({ ...doc.goals.cgpa, current: 8.05 }), 0.5);
});
test('new settings never change earlier scores', () => {
  let doc = seedDoc();
  doc.days['2027-02-01'] = { wake: true };
  doc = applyOps(doc, [{ p: ['settings', '2027-02-02'], v: { ...defaultSettings, points: { ...defaultSettings.points, wake: 50 } } }]);
  near(dayScore(doc, '2027-02-01'), 2);
  assert.equal(planFor(doc, '2027-02-02').tasks[0].points, 12);
});
test('periods step across the year', () => {
  assert.equal(shiftPeriod(periodOf('quarter', '2027-05-05'), 1).key, 'q2027-3');
  assert.equal(shiftPeriod(periodOf('month', '2027-03-31'), -1).to, '2027-02-28');
  assert.equal(periodOf('week', '2027-01-03').from, '2026-12-28');
});
test('fitness ratings run both ways and stay within 1 to 10', () => {
  const m = (id: string) => MEASURES.find((x) => x.id === id)!;
  near(rate(seedDoc(), m('pullups'), 9), 5.5);
  near(rate(seedDoc(), m('fivek'), 10), 10);
  near(rate(seedDoc(), m('fivek'), 60), 1);
  assert.equal(rate(seedDoc(), m('weight'), 70), null);
});
test('changes are checked before they are saved', () => {
  assert.ok(validOps([{ p: ['days', '2027-01-01', 'wake'], v: true }]));
  assert.ok(!validOps([{ p: ['days', '__proto__', 'x'], v: 1 }]));
  assert.ok(!validOps([{ p: ['auth', 'hash'], v: 1 }]));
  assert.ok(!validOps([{ p: ['days'], v: {} }]));
  const doc = applyOps(seedDoc(), [{ p: ['days', '2027-01-01', 'parts', 'japji'], v: true }, { p: ['goals', 'cfa'], v: null }]);
  assert.equal(doc.days['2027-01-01'].parts?.japji, true);
  assert.equal(doc.goals.cfa, undefined);
});
test('one question covers building and marketing, only in app months', () => {
  const ask = (d: string) => planFor(seedDoc(), d).tasks.find((t) => t.id === 'app')?.ask?.text;
  assert.equal(ask('2027-02-17'), 'What am I building or marketing today?');
  assert.equal(ask('2027-07-10'), undefined);
});
test('Sunday review finds what to fix, trends, patterns and the cost of not fixing', () => {
  const doc = seedDoc();
  doc.settings['0000-00-00'] = { ...defaultSettings, startDate: '2027-02-01' };
  assert.equal(reviewWeek(doc, '2027-02-01', '2027-02-01'), null);
  for (const d of rangeOf('2027-02-01', '2027-02-14')) doc.days[d] = { ...full };
  for (const d of rangeOf('2027-02-08', '2027-02-11')) doc.days[d] = { ...full, sleep: 5, calls: 0, cfa: 0 };
  const r = reviewWeek(doc, '2027-02-08', '2027-02-14')!;
  assert.equal(r.days, 6);
  assert.deepEqual(r.fix.slice(0, 2).map((h) => h.id), ['cfa', 'calls']);
  assert.ok(r.worse.some((h) => h.id === 'calls') && !r.better.length);
  near(r.fix[1].lostPerDay, 20 / 6);
  assert.match(r.avoid[0], /slept under 6 hours.*45 points lower \(4 days against 9\)/);
  assert.match(r.fix[0].future, /CFA exam with about [\d,]+ of the [\d,]+ study hours/);
  assert.match(r.fix[1].future, /fewer calls by the end of the year/);
});
test('activity map shades each day by how much of it was finished', () => {
  const doc = seedDoc();
  doc.days['2027-02-01'] = full;
  doc.days['2027-02-02'] = { wake: true, rehras: true, gym: 'done' };
  doc.days['2027-02-04'] = { ...full, wake: false };
  doc.days['2027-02-05'] = { wake: true, rehras: true, gym: 'done', nightpaath: true, calls: 15 };
  const at = Object.fromEntries(activity(doc, '2027-02-01', '2027-02-05').map((s) => [s.date, s]));
  assert.deepEqual(Object.values(at).map((s) => s.level), [4, 1, 0, 3, 1]);
  assert.deepEqual([at['2027-02-02'].done, at['2027-02-02'].of], [3, 13]);
});
test('streaks survive an unfinished today, planned rest and days off the plan', () => {
  const doc = seedDoc();
  for (const d of ['2027-01-20', '2027-01-21', '2027-01-22', '2027-01-23']) doc.days[d] = { ...full, gym: d === '2027-01-22' ? undefined : 'done' };
  assert.deepEqual(habitStreak(doc, 'wake', '2027-01-24'), { now: 4, best: 4 });
  assert.deepEqual(habitStreak(doc, 'wake', '2027-01-25'), { now: 0, best: 4 });
  assert.equal(habitStreak(doc, 'gym', '2027-01-21').now, 2);
  assert.equal(habitStreak(doc, 'gym', '2027-01-23').now, 0);
  doc.days['2027-01-22'].gym = 'done';
  assert.equal(habitStreak(doc, 'gym', '2027-01-24').now, 3);
  assert.equal(habitStreak(doc, 'calls', '2027-01-23').now, 1);
  assert.equal(dayStreak(doc, '2027-01-21', 70).now, 2);
  assert.equal(dayStreak(doc, '2026-12-28', 70).now, 0);
});

test('appointments come out in order, with running ones first', () => {
  let doc = seedDoc();
  doc = applyOps(doc, [{ p: ['events', 'late'], v: { title: 'Late', date: '2027-03-16', time: '18:00' } }, { p: ['events', 'early'], v: { title: 'Early', date: '2027-03-16', time: '09:00' } }]);
  const list = allEvents(doc, '2027-03-16');
  assert.deepEqual(upcoming(list, '2027-03-16', 3).map((e) => e.title), ['Semester 4 mid-terms', 'Early', 'Late']);
  const edited = applyOps(doc, [{ p: ['events', 'early'], v: { title: 'Moved', date: '2027-03-17' } }]);
  const updated = allEvents(edited, '2027-03-16');
  assert.deepEqual(updated.filter(e => e.id === 'early'), [{ id: 'early', own: true, title: 'Moved', date: '2027-03-17' }]);
  assert.equal(eventsOn(list, '2027-03-19').length, 0);
  assert.ok(upcoming(list, '2027-08-20', 5).some((e) => e.id === 'cfa-exam'));
});
test('gym week is push, pull, legs, push, pull and can be changed', () => {
  let doc = seedDoc();
  const week = () => rangeOf('2027-02-01', '2027-02-07').map((d) => splitFor(doc, d));
  assert.deepEqual(week(), ['push', 'pull', 'legs', 'push', 'pull', 'rest', 'rest']);
  const ops = [{ p: ['gym', 'weeks', '2027-02-06'], v: { d6: 'legs' } }, { p: ['gym', 'moves', 'legs'], v: 'Squat' }];
  assert.ok(validOps(ops));
  doc = applyOps(doc, ops);
  assert.equal(week()[5], 'legs');
  assert.equal(splitFor(doc, '2027-01-30'), 'rest'); // earlier weeks keep the old plan
  assert.equal(movesFor(doc, 'legs'), 'Squat');
});
test('fitness update opens at month end, waits a week, and closes once added', () => {
  const doc = seedDoc();
  const due = (d: string) => monthUpdate(doc, d).due;
  assert.deepEqual(['2027-01-05', '2027-01-28', '2027-01-29', '2027-02-07', '2027-02-08'].map(due), [false, false, true, true, false]);
  doc.fitness['2027-02-02'] = { weight: 70 };
  assert.equal(due('2027-02-03'), false);
  assert.equal(monthUpdate(doc, '2027-02-03').from, '2027-02-26');
  doc.fitness['2027-02-26'] = { weight: 69 };
  assert.equal(monthUpdate(doc, '2027-02-27').from, '2027-03-29');
});

test('content adds bonus points on its day: 5 for the first in a week, 2 for the next two', () => {
  const doc = seedDoc(), piece = (date: string) => ({ title: 'x', kind: 'video' as const, where: 'X', date });
  assert.ok(validOps([{ p: ['content', 'a'], v: piece('2027-02-02') }]));
  doc.content = { a: piece('2027-02-02') };
  near(dayScore(doc, '2027-02-02'), 5);
  Object.assign(doc.content, { b: piece('2027-02-06'), c: piece('2027-02-06'), d: piece('2027-02-06') });
  near(dayScore(doc, '2027-02-06'), 4);
  doc.days['2027-02-02'] = full;
  near(dayScore(doc, '2027-02-02'), 100);
  doc.content.e = piece('2027-02-08');
  assert.deepEqual(contentWeeks(doc, '2027-02-16'), { now: 2, best: 2 });
  assert.deepEqual(contentWeeks(doc, '2027-02-22'), { now: 0, best: 2 });
});

test('screen time takes points off as Gurchit set them', () => {
  const doc = seedDoc(), d = '2027-02-01';
  const at = (h: number, log: object) => { doc.days[d] = { ...log, screen: h }; return dayScore(doc, d); };
  for (const [h, score] of [[2.5, 100], [3, 100], [3.01, 99.5], [4, 99.5], [4.01, 99], [5, 99], [5.01, 97], [6, 97], [6.01, 95], [9, 95]]) near(at(h, full), score);
  near(at(3, { wake: true, cfa: 2.5, app: true, calls: 15 }), 53.5);
  near(at(8, {}), 0);
});
test('a book is split into days, and a night of reading adds up to 3 points', () => {
  let doc = seedDoc();
  doc = applyOps(doc, [{ p: ['books', 'b'], v: { title: 'B', pages: 95, added: '2027-02-01' } }, { p: ['days', '2027-02-01', 'read', 'b'], v: 4 }]);
  near(dayScore(doc, '2027-02-01'), 1.5);
  assert.equal(reading(doc, 'b', '2027-02-02').perDay, 10);
  assert.equal(reading(doc, 'b', '2027-02-02').ends, '2027-02-11');
  doc.days['2027-02-02'] = { read: { b: 88 } };
  assert.equal(bookFor(doc, '2027-02-03')!.goal, 3);
  doc.days['2027-02-03'] = { read: { b: 3 } };
  near(dayScore(doc, '2027-02-03'), 3);
  assert.equal(bookFor(doc, '2027-02-04'), null);
});
test('a focus session splits study around breaks and never counts a break', () => {
  const s = { length: 90, breaks: 2, rest: 10 }, m = 60000;
  assert.equal(fullTime(s), 110);
  const at = (min: number) => { const f = focusAt(s, min * m); return [f.onBreak, f.index, f.studied / m, f.left / m, f.done]; };
  assert.deepEqual(at(0), [false, 0, 0, 30, false]);
  assert.deepEqual(at(35), [true, 0, 30, 5, false]);
  assert.deepEqual(at(40), [false, 1, 30, 30, false]);
  assert.deepEqual(at(75), [true, 1, 60, 5, false]);
  assert.deepEqual(at(500), [false, 2, 90, 0, true]);
  assert.deepEqual([focusAt({ ...s, breaks: 0 }, 45 * m).studied / m, focusAt({ ...s, breaks: 0 }, 90 * m).done], [45, true]);
  assert.deepEqual([maxBreaks(5), maxBreaks(25), maxBreaks(180)], [0, 4, 6]);
});
test('the focus dial reads 3 hours a turn and does not jump over the top', () => {
  assert.deepEqual([dialMinutes(1, 0, null), dialMinutes(0, 1, null), dialMinutes(-1, 0, null)], [45, 90, 135]);
  assert.equal(dialMinutes(0.05, -1, 175), 180);
  assert.equal(dialMinutes(-0.05, -1, 10), 5);
});
test('income counts one-time and monthly jobs, and stops when a job stops', () => {
  const doc = seedDoc();
  assert.equal(goalsOn(doc, '2027-03-21').income.current, 0);
  doc.money = {
    a: { job: 'A', client: 'x', amount: 10000, date: '2027-01-31', monthly: true },
    b: { job: 'B', client: 'y', amount: 5000, date: '2027-03-25' },
  };
  assert.deepEqual(paydays(doc.money.a, '2027-01-01', '2027-04-30'), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  assert.deepEqual(incomeIn(doc, '2027-03-01', '2027-03-31', '2027-03-21'), { expected: 15000, received: 0 });
  assert.deepEqual(incomeIn(doc, '2027-01-01', '2027-12-31', '2027-03-21'), { expected: 125000, received: 20000 });
  assert.equal(goalsOn(doc, '2027-03-21').income.current, 10000);
  doc.money.a.ended = '2027-03-21';
  assert.deepEqual(incomeIn(doc, '2027-01-01', '2027-12-31', '2027-03-21'), { expected: 25000, received: 20000 });
  assert.deepEqual([canRestart(doc.money.a, '2027-03-30'), canRestart(doc.money.a, '2027-03-31'), canRestart(doc.money.b, '2027-03-31')], [true, false, false]);
  assert.ok(validOps([{ p: ['money', 'c'], v: doc.money.b }, { p: ['thoughts', 'a'], v: { text: 'x', at: 1 } }]));
});
test('a fitness update starts from the last value of each measure', () => {
  const doc = seedDoc();
  doc.fitness = { '2027-01-02': { pullups: 5, weight: 74 }, '2027-02-28': { pullups: 7 }, '2027-03-31': { pullups: 9 } };
  assert.deepEqual(standing(doc, '2027-03-15'), { pullups: { value: 7, date: '2027-02-28' }, weight: { value: 74, date: '2027-01-02' } });
});
test('a review lists what went well and the diary, and a past one never changes', () => {
  const doc = seedDoc();
  for (const d of rangeOf('2027-02-01', '2027-02-28')) doc.days[d] = { ...full, calls: 15 };
  doc.days['2027-02-10'] = { cfa: 1, diary: { learned: 'Bonds' } };
  doc.days['2027-02-14'].diary = { learned: 'Rates' };
  doc.fitness = { '2027-01-31': { pullups: 5, run: 20 }, '2027-02-27': { pullups: 8, run: 18 } };
  const feb = periodOf('month', '2027-02-05'), r = reviewPeriod(doc, feb, '2027-03-01')!, good = wentWell(doc, feb, '2027-03-01', r).join(' ');
  assert.match(good, /27 of 28 days reached 70/);
  assert.match(good, /made 405 cold calls/);
  assert.match(good, /Pull-ups in one set went from 5 to 8 reps/);
  assert.doesNotMatch(good, /Run without stopping/);
  assert.deepEqual(diaryNotes(doc, feb, 'learned').map((n) => n.text), ['Bonds', 'Rates']);
  doc.days['2027-03-05'] = full;
  assert.deepEqual(reviewPeriod(doc, feb, '2027-06-01'), r);
});
test('the monthly review opens on the 29th and finished reviews are kept', () => {
  const due = (d: string) => monthReviewDue(d, (x) => periodOf('month', x))?.key;
  assert.deepEqual(['2027-03-28', '2027-03-29', '2027-03-31', '2027-04-02', '2027-04-03', '2027-02-27', '2027-02-28'].map(due), [undefined, 'm2027-03', 'm2027-03', 'm2027-03', undefined, undefined, 'm2027-02']);
  const doc = seedDoc(), weeks = ['2027-01-04', '2027-01-11', '2027-01-18'].map((d) => periodOf('week', d));
  for (const d of rangeOf('2027-01-11', '2027-01-17')) doc.days[d] = full;
  const past = pastReviews(doc, weeks, '2027-01-20');
  assert.deepEqual(past.map((x) => x.p.from), ['2027-01-11', '2027-01-04']);
  assert.ok(past[0].change! > 0);
});

test('commas go in as a number is typed', async () => {
  const { commas, caretAfter } = await import('../lib/commas.ts');
  assert.deepEqual(['', '0', '999', '1000', '50000', '100000', '12345678', '1234.5', '₹1,00,000', '1.2.3', 'abc'].map(commas), ['', '0', '999', '1,000', '50,000', '1,00,000', '1,23,45,678', '1,234.5', '1,00,000', '1.23', '']);
  assert.equal(caretAfter('1000', 4, '1,000'), 5); // typing at the end
  assert.equal(caretAfter('1000', 1, '1,000'), 1); // deleting back over a comma does not get stuck behind it
  assert.equal(caretAfter('12,000', 2, '12,000'), 2);
});

test('ideal: everything done is 10, 80% is 8, and extra of one thing hides nothing', async () => {
  const { idealFor, idealScore, reportsDue } = await import('../lib/ideal.ts');
  const month = (n: string) => periodOf('month', `2027-${n}-01`);
  const perfect = (doc: ReturnType<typeof seedDoc>, m: string, share = 1) => {
    for (const d of rangeOf(month(m).from, month(m).to)) {
      const log: Record<string, unknown> = {};
      for (const t of planFor(doc, d).tasks) if (t.id === 'water') log.water = { test: 3000 }; else if (t.kind === 'amount') log[t.id] = t.target! * share; else if (t.kind === 'gym') { if (splitFor(doc, d) !== 'rest') log.gym = 'done'; } else if (t.kind === 'parts') log.parts = allParts; else if (t.id === 'diaryDone') log.diary = { happened: 'Written' }; else log[t.id] = true;
      doc.days[d] = log;
      if (new Date(d).getUTCDay() === 0) (doc.content ??= {})['c' + d] = { date: d, title: 'x', kind: 'written', where: 'X' };
    }
  };
  const doc = seedDoc();
  for (const m of ['01', '02', '03', '04', '05', '06']) perfect(doc, m);
  for (const m of ['01', '02', '03', '04', '05', '06']) near(idealScore(doc, month(m), '2027-07-01'), 100);
  const jan = idealFor(doc, month('01'), '2027-02-01');
  assert.deepEqual(jan.aims.map((a) => a.id).sort(), ['calls', 'cfa', 'content', 'diaryDone', 'exam', 'gurudwara', 'gym', 'naam', 'nightpaath', 'paath', 'rehras', 'sleep', 'steps', 'wake', 'water']);
  assert.equal(jan.aims.find((a) => a.id === 'exam')!.target, 110); // 22 exam days of 5 hours
  assert.equal(jan.aims.find((a) => a.id === 'gym')!.target, 16);
  // 24 of 30 days done in full in April is close to 8
  const apr = seedDoc(); perfect(apr, '04');
  for (const d of ['05', '10', '15', '20', '25', '30']) { delete apr.days['2027-04-' + d]; delete apr.content!['c2027-04-' + d]; }
  assert.ok(Math.abs(idealScore(apr, month('04'), '2027-05-01')! - 80) < 2);
  // every amount at 80% gives exactly 8.0 for each, extra calls stay at 10
  const low = seedDoc(); perfect(low, '04', 0.8);
  for (const d of rangeOf('2027-04-01', '2027-04-30')) low.days[d].calls = 40;
  const a = Object.fromEntries(idealFor(low, month('04'), '2027-05-01').aims.map((x) => [x.id, x.mark]));
  near(a.cfa!, 80); near(a.sleep!, 80); near(a.calls!, 100);
  // running and future months
  const run = idealFor(doc, month('04'), '2027-04-11');
  assert.ok(run.running); near(run.score, 100); near(run.aims.find((x) => x.id === 'wake')!.due, 1 / 3);
  assert.equal(idealScore(doc, month('08'), '2027-07-01'), null);
  assert.ok(idealFor(doc, month('08'), '2027-07-01').aims.length > 8);
  assert.equal(idealScore(doc, month('01'), '2026-12-31'), null);
  // three and six months: the average of finished months, looking back only
  for (const d of rangeOf('2027-04-01', '2027-06-30')) delete doc.days[d];
  for (const k of Object.keys(doc.content!)) if (k > 'c2027-04') delete doc.content![k];
  near(idealScore(doc, periodOf('quarter', '2027-02-01'), '2027-07-01'), 100);
  near(idealScore(doc, periodOf('quarter', '2027-05-01'), '2027-07-01'), 0);
  near(idealScore(doc, periodOf('half', '2027-05-01'), '2027-07-01'), 50);
  near(idealScore(doc, periodOf('quarter', '2027-05-01'), '2027-05-10'), 0);
  assert.equal(idealScore(doc, periodOf('quarter', '2027-05-01'), '2027-04-20'), null);
  const due = (d: string) => reportsDue(doc, d).map((x) => x.p.key);
  assert.deepEqual([due('2027-01-01'), due('2027-02-01'), due('2027-02-04'), due('2027-04-02'), due('2027-07-01')], [[], ['m2027-01'], [], ['m2027-03', 'q2027-1'], ['m2027-06', 'q2027-2', 'h2027-1']]);
});

test('nutrition: a PDF table, a list and a food by food list are read', async () => {
  const { readFood, dateIn } = await import('../lib/food.ts');
  const row = (...a: string[]) => a.flatMap((s, i) => (s ? [{ x: 40 + i * 80, end: 40 + i * 80 + s.length * 5, s }] : []));
  // an empty column must not shift the numbers after it
  assert.deepEqual(readFood([row('Food', 'Energy (kcal)', 'Protein (g)', 'Fat (g)', 'Carbs (g)'), row('Eggs', '156', '12.6', '10.6', '1.1'), row('Daily total', '2,105', '131.5', '', '240.2')]).food, { kcal: 2105, protein: 131.5, carbs: 240.2 });
  assert.deepEqual(readFood([row('Energy', '8786 kJ', '98%'), row('Net Carbs', '190 g'), row('Carbs', '230 g'), row('Trans-Fats', '0.4 g'), row('Saturated Fat', '20 g'), row('Fat', '70 g'), row('Vitamin A', '900 IU'), row('Sodium', '2.1 g')]).food, { kcal: 2100, carbs: 230, transfat: 0.4, satfat: 20, fat: 70, sodium: 2100 });
  assert.deepEqual(readFood([row('Roti: Calories 330, Protein 9 g'), row('Total: Calories 850, Protein 45 g'), row('Protein goal: 150 g'), row('Calorie goal 2,500')]).food, { kcal: 850, protein: 45 });
  assert.deepEqual(readFood([row('Invoice 42')]).food, {});
  assert.deepEqual(['March 20, 2027', '20 Mar 2027', '20/03/2027', '2027-03-20 to 2027-03-21', 'none'].map(dateIn), ['2027-03-20', '2027-03-20', '2027-03-20', null, null]);
  assert.ok(validOps([{ p: ['food', '2027-03-20'], v: { kcal: 2100 } }]));
});

test('diet: targets follow the logged weight, and a period is rated against them', async () => {
  const { targetsFor, dietFor, closeness } = await import('../lib/diet.ts');
  const doc = seedDoc();
  assert.equal(targetsFor(doc, '2027-03-01'), null);
  doc.fitness['2027-01-02'] = { weight: 93, height: 166 };
  const t = targetsFor(doc, '2027-03-01')!;
  assert.deepEqual([t.goalWeight, ...t.aims.slice(0, 4).map((a) => a.value)], [63, 2200, 100, 300, 65]);
  assert.equal(closeness({ id: 'sodium', value: 2000, limit: true }, 2500), 0.8);
  assert.equal(closeness({ id: 'kcal', value: 2000 }, 2500), 0.75);
  doc.food = { '2027-03-01': { kcal: 2200, protein: 65, carbs: 270, fat: 65 } };
  doc.days['2027-03-01'] = { sleep: 8 };
  const d = dietFor(doc, periodOf('month', '2027-03-01'), '2027-03-03');
  assert.deepEqual([d.logged, d.of, d.score], [1, 2, 91]);
});

test('Coming up shows all active events or two future events in order', () => {
  const event = (date: string, to?: string) => ({ date, to, title: date, id: date, own: true });
  const items = [event('2027-01-02', '2027-01-04'), event('2027-01-04'), event('2027-01-04'), event('2027-01-05')];
  assert.deepEqual(comingUp(items, '2027-01-04'), items.slice(0, 3));
  assert.deepEqual(comingUp(items, '2027-01-01'), items.slice(0, 2));
  assert.deepEqual(comingUp(items, '2027-01-06'), []);
});

test('January gym break keeps exam study and the daily points budget', () => {
  const doc = seedDoc();
  for (const day of ['01', '02', '03', '04', '05', '06', '07', '08']) {
    const plan = planFor(doc, '2027-01-' + day);
    assert.equal(plan.total, 100);
    assert.ok(plan.tasks.some(t => t.id === 'exam'));
    assert.equal(plan.tasks.some(t => t.id === 'gym'), day === '08');
    assert.equal(plan.tasks.some(t => t.id === 'gurudwara'), day <= '04');
  }
  doc.days['2027-01-04'] = { media: { sample: { kind: 'Podcast', title: 'Episode', minutes: 8, duration: 40 } } };
  assert.equal(readingBonus(doc, '2027-01-04'), defaultSettings.readPoints);
});


test('water and diary earn points through logging or manual completion', () => {
  const date = '2027-01-02', doc = seedDoc();
  const plan = planFor(doc, date);
  assert.equal(plan.total, 100);
  assert.equal(plan.tasks.find(t => t.id === 'water')?.points, 5);
  assert.equal(plan.tasks.find(t => t.id === 'diaryDone')?.points, 2);
  doc.days[date] = { water: { first: 1500 } };
  near(dayScore(doc, date), 2.5);
  doc.days[date].diary = { happened: 'A good day' };
  near(dayScore(doc, date), 4.5);
  doc.days[date].diary = { happened: '   ' };
  near(dayScore(doc, date), 2.5);
  doc.days[date].diaryDone = true;
  near(dayScore(doc, date), 2.5);
  doc.days[date].diary = { learned: 'Learned something' };
  doc.days[date].water = { edited: 3000 };
  near(dayScore(doc, date), 7);
  assert.ok(!planFor(doc, '2027-01-01').tasks.some(t => t.id === 'water' || t.id === 'diaryDone'));
});

test('requested task points and the screen time deduction', async () => {
  const { screenCost } = await import('../lib/extras.ts');
  for (const date of ['2027-01-02', '2027-01-05', '2027-01-08', '2027-02-01']) {
    const plan = planFor(seedDoc(), date);
    assert.equal(plan.total, 100);
    const points = Object.fromEntries(plan.tasks.map(t => [t.id, t.points]));
    assert.deepEqual([points.sleep, points.paath, points.steps, points.exam ?? points.cfa, points.rehras], [7, 10, 10, 40, 3]);
  }
  const doc = seedDoc(), date = '2027-02-01';
  for (const [extra, cost] of [[0, 0], [0.1, 0.5], [1, 0.5], [1.1, 1], [2, 1], [2.1, 3], [3, 3], [3.1, 5]]) {
    doc.days[date] = { screen: 3 + extra };
    assert.equal(screenCost(doc, date, 100), cost);
  }
});
