// The real app with made-up data, for showing the design. Nothing is sent or saved.
import { createRoot } from 'react-dom/client';
import '../app/globals.css';
import Planner, { type Start } from '../components/Planner.tsx';
import { PAATH_PARTS, seedDoc, type Doc } from '../lib/plan.ts';
import { periodOf, rangeOf } from '../lib/dates.ts';
import { applyOps } from '../lib/ops.ts';

const TODAY = '2027-03-21';
function sample(): Doc {
  const doc = seedDoc();
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const d of rangeOf('2027-01-01', '2027-03-20')) {
    const q = 0.5 + 0.48 * r(), late = r() < 0.2, y = () => r() < q + (late ? -0.25 : 0.1);
    doc.days[d] = {
      wake: !late, sleep: late ? 5.5 : 7, gym: y() ? 'done' : undefined, rehras: y(), nightpaath: y(), app: y(),
      steps: y() ? 10000 : 6000, naam: y() ? 1000 : 600, calls: r() < 0.55 ? 15 : 9, cfa: y() ? 5 : 1.5, exam: y() ? 5 : 3,
      parts: Object.fromEntries(PAATH_PARTS.map(([id]) => [id, y()])),
    };
  }
  for (const d of rangeOf('2027-03-13', '2027-03-20')) Object.assign(doc.days[d], { cfa: 5, wake: true, sleep: 7, steps: 10000, gym: 'done' });
  doc.days[TODAY] = {
    wake: true, sleep: 7, cfa: 2.5, steps: 6000, naam: 400, parts: Object.fromEntries(PAATH_PARTS.map(([id]) => [id, true])),
    answers: { cfa: 'Fixed income: duration', app: 'Sample note: finish the login screen, then fix the slow image upload. Ask two friends to try the first version tonight and write down every place they get stuck.' },
  };
  doc.goals.cfa.current = 40; doc.goals.cgpa.current = 7.9; doc.goals.income.current = 25000;
  doc.fitness['2027-01-02'] = { pullups: 5, pushups: 20, plank: 70, run: 15, walk: 60, resting: 74, weight: 74, height: 175 };
  doc.fitness['2027-03-14'] = { pullups: 9, pushups: 32, plank: 125, run: 28, walk: 90, resting: 66, weight: 71.5 };
  doc.days['2027-03-20'].diary = { happened: 'Sample entry: finished the week\'s last mock test before lunch.', learned: 'Sample entry: duration falls when the coupon rises.' };
  doc.days['2027-02-09'].diary = { happened: 'Sample entry: the salon said yes to a trial.', calls: 'Sample entry: calling before 11 gets more owners on the line.' };
  doc.days['2027-02-22'].diary = { learned: 'Sample entry: short questions keep people talking.', insight: 'Sample entry: I study better before lunch.' };
  doc.days['2027-03-18'].diary = { calls: 'Sample entry: ask about their booking problem before talking about the service.' };
  doc.days[TODAY].diary = { happened: 'Sample entry: met a cafe owner who wants a demo.' };
  doc.events!.s1 = { title: 'Sample: cafe demo call', date: TODAY, time: '16:30', place: 'Google Meet' };
  doc.events!.s2 = { title: 'Sample: dentist', date: '2027-03-24', time: '11:00' };
  doc.events!.s3 = { title: 'Sample: client onboarding', date: '2027-03-30', time: '18:00' };
  doc.content = { a: { title: 'Sample: thread on booking mistakes cafes make', kind: 'written', where: 'X', date: '2027-03-10' } };
  doc.thoughts = Object.fromEntries([['Sample: approach cafe owners by showing a missed-call demo on their own number first.', '03-20T18:40'], ['Sample: ask every happy client for two names.', '03-18T21:05'],
    ['Sample: idea for later. When a client says the price is too high, do not lower it. Offer one smaller piece of the work first, get a result in two weeks, and then show them the full plan.', '03-16T10:30'], ['Sample: call the salon back Friday.', '03-15T19:00'],
    ['Sample: write a post on what 100 cold calls taught me.', '03-15T13:20'], ['Sample: look up how salons take bookings before the next call.', '03-11T09:10']].map(([text, at], i) => ['t' + i, { text, at: Date.parse(`2027-${at}`) + i * 1000 }]));
  doc.money = {
    a: { job: 'Sample: booking assistant', client: 'Sample Cafe', amount: 15000, date: '2027-01-28', monthly: true },
    b: { job: 'Sample: review replies', client: 'Sample Bakery', amount: 8000, date: '2027-03-05', monthly: true },
    c: { job: 'Sample: website chatbot', client: 'Sample Salon', amount: 20000, date: '2027-02-12' },
  };
  doc.books = { b: { title: 'Sample book', pages: 240, added: '2027-03-08' } };
  for (const d of rangeOf('2027-03-08', '2027-03-20')) Object.assign(doc.days[d], { read: { b: d.endsWith('4') ? 6 : 10 }, screen: 1.5 + (Number(d.slice(8)) % 5) * 0.75 });
  doc.reviews = { 'm2027-02': { good: 'Sample: signed the first monthly client.' }, 'w2027-03-08': { good: 'Sample: gym all five days for the first time.', fix: 'Phone outside the bedroom by 9 pm.' } };
  doc.food = Object.fromEntries(rangeOf('2027-03-12', TODAY).map((d, i) => [d, { kcal: 2050 + ((i * 137) % 420), protein: 112 + ((i * 7) % 26), carbs: 250, fat: 68, fibre: 29, sugar: 46, sodium: 1850, iron: 13.4, calcium: 910, vitc: 84 }]));
  doc.topics = Object.fromEntries([['Ethical and Professional Standards', 1], ['Quantitative Methods', 3], ['Economics', 2], ['Financial Statement Analysis', 2], ['Corporate Finance', 1],
    ['Equities', 1], ['Fixed Income', 1], ['Derivatives', 0], ['Alternative Investments', 0], ['Portfolio Construction', 0]].map(([name, stage], i) => ['t' + i, { name: String(name), stage: Number(stage), order: i }]));
  return doc;
}

let doc = sample(), texts: Record<string, string> = {}, signedIn = true;
for (const [id, name] of [...PAATH_PARTS, ['rehras', 'Rehras Sahib'], ['nightpaath', 'Night paath']]) {
  if (id !== 'meditation') texts[id] = `Sample text.\n\nThe full text of ${name.replace(/^3 /, '')} will show here, exactly as you add it.\n\nScroll to read. Use A− and A+ at the top to change the size.`;
}
const reply = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json' } });
window.fetch = async (url, init) => {
  const path = String(url), body = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
  if (path === '/api/auth') { if (body) signedIn = body.action !== 'logout'; return reply({ status: signedIn ? 'in' : 'out' }); }
  if (path === '/api/texts') { if (body) texts = { ...texts, [body.id]: body.text }; return reply(texts); }
  if (path === '/api/food') return reply({ date: null, food: { kcal: 2240, protein: 128, carbs: 262, fat: 71, fibre: 31, sugar: 48, sodium: 1890, iron: 14.2, calcium: 960, vitc: 88 } });
  if (!signedIn) return reply({}, 401);
  if (body) doc = applyOps(doc, body.ops);
  return reply(doc);
};

const STARTS: Record<string, Partial<Start>> = {
  today: {}, evening: { hour: 18 }, night: { hour: 21 }, progress: { tab: 'Progress' }, income: { tab: 'Progress', page: 'Income' }, study: { tab: 'Progress', page: 'Study' }, ideal: { tab: 'Progress', page: 'Ideal' }, ideal1: { tab: 'Progress', page: 'Ideal', period: periodOf('month', '2027-02-01') }, ideal3: { tab: 'Progress', page: 'Ideal', period: periodOf('quarter', '2027-02-01') }, plan: { tab: 'Progress', page: 'Ideal', period: periodOf('month', '2027-05-01') }, report: { today: '2027-04-01' }, past: { tab: 'Progress', page: 'Past' }, month: { view: 'review', period: periodOf('month', '2027-02-01') }, thoughts: { tab: 'Library' }, diary: { tab: 'Library', page: 'Diary' }, fitness: { tab: 'Fitness' }, nutrition: { tab: 'Fitness', page: 'Nutrition' }, calendar: { tab: 'Plan' }, settings: { tab: 'Plan', page: 'Settings' },
  nitnem: { view: 'nitnem' }, focus: { view: 'focus', focus: { task: 'cfa', name: 'CFA study', hours: true, date: TODAY, length: 90, breaks: 2, rest: 10, used: 0, startedAt: null } }, review: { view: 'review', period: periodOf('week', '2027-03-15') }, login: { login: true },
};
const root = createRoot(document.getElementById('root')!);
let n = 0;
function show() {
  const [name, device] = location.hash.slice(1).split('/'), start = STARTS[name] ?? {};
  // The space a real iPhone or iPad keeps free at the top and bottom.
  const [top, bottom] = { iphone: [59, 34], ipad: [24, 20] }[device] ?? [0, 0];
  document.documentElement.style.cssText = device ? `--st:${top}px;--sb:${bottom}px` : '';
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('planner-')).forEach((k) => localStorage.removeItem(k));
  } catch { /* storage can be blocked in a preview */ }
  if (name === 'nitnem') doc = applyOps(doc, PAATH_PARTS.map(([id]) => ({ p: ['days', TODAY, 'parts', id], v: null })));
  signedIn = name !== 'login';
  scrollTo(0, 0);
  root.render(<Planner key={n++} start={{ today: TODAY, hour: 9, ...start }} />);
}
addEventListener('hashchange', show);
show();
