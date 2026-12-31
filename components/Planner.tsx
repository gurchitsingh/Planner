'use client';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { todayLocal, type Period } from '../lib/dates.ts';
import { TINTS, partOfDay, tint } from '../lib/colour.ts';
import type { Op } from '../lib/ops.ts';
import { PAATH_PARTS } from '../lib/plan.ts';
import { useSaved } from './device.ts';
import Focus, { type FocusRun } from './Focus.tsx';
import Backdrop from './Backdrop.tsx';
import Calendar from './Calendar.tsx';
import Diary from './Diary.tsx';
import Fitness from './Fitness.tsx';
import { Books } from './Extras.tsx';
import Ideal from './Ideal.tsx';
import Login from './Login.tsx';
import Money from './Money.tsx';
import Nutrition from './Nutrition.tsx';
import Paath from './Paath.tsx';
import Settings from './Settings.tsx';
import Past from './Past.tsx';
import Progress from './Progress.tsx';
import Review from './Review.tsx';
import Thoughts from './Thoughts.tsx';
import Today from './Today.tsx';
import Topics from './Topics.tsx';
import { startHaptics } from './haptics.ts';
import { slideAway } from './motion.ts';
import { Cols, Pick } from './ui.tsx';
import { useSync } from './useSync.ts';

const TABS = ['Today', 'Progress', 'Library', 'Fitness', 'Plan'] as const;
type Tab = (typeof TABS)[number];
/** Tabs that hold more than one page. The page names sit at the top of the screen, and each tab opens on the one last used. */
const PAGES: Partial<Record<Tab, string[]>> = { Progress: ['Scores', 'Ideal', 'Income', 'Study', 'Past'], Library: ['Thoughts', 'Diary'], Fitness: ['Training', 'Nutrition'], Plan: ['Calendar', 'Settings'] };
const REMOVABLE = ['events', 'content', 'books', 'topics', 'money', 'thoughts', 'food'];
const ICONS = {
  Today: 'M3 18h18M6 18a6 6 0 0 1 12 0M12 5v3M4.5 9.5l2 2M19.5 9.5l-2 2',
  Progress: 'M4 20V12M10 20V6M16 20v-6M21 20H3',
  Library: 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z',
  Fitness: 'M3 12h18M6 8v8M18 8v8M9 6v12M15 6v12',
  Plan: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
};

type View = 'focus' | 'nitnem' | 'rehras' | 'nightpaath' | 'review';
export type Start = { today: string; tab?: Tab; page?: string; view?: View; period?: Period; login?: boolean; focus?: FocusRun; hour?: number };

export default function Planner({ start }: { start?: Start }) {
  const [hour, setHour] = useState(start?.hour ?? 12);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const look = () => setScrolled(scrollY > 8);
    addEventListener('scroll', look, { passive: true });
    return () => removeEventListener('scroll', look);
  }, []);
  return <div style={tint(TINTS[partOfDay(hour)])}><Backdrop hour={hour} /><div className="veil" data-on={scrolled} aria-hidden="true" /><Screens {...{ start, hour, setHour }} /></div>;
}

/** `start` opens a chosen screen on a fixed day. Only the design preview uses it. */
function Screens({ start, hour, setHour }: { start?: Start; hour: number; setHour: (h: number) => void }) {
  const [needLogin, setNeedLogin] = useState(!!start?.login);
  const [tab, setTab] = useState<Tab>(start?.tab ?? 'Today');
  const [pages, setPages] = useState<Partial<Record<Tab, string>>>(start?.tab && start.page ? { [start.tab]: start.page } : {});
  const [today, setToday] = useState(start?.today ?? '');
  const [focus, setFocus] = useSaved<FocusRun | null>('planner-focus', start?.focus ?? null);
  const [open, setOpen] = useState<{ view: View; period?: Period; date?: string } | null>(start?.view ? { view: start.view, period: start.period, date: start.today } : null);
  const [report, setReport] = useState(start?.page === 'Ideal' ? start.period : undefined);
  const main = useRef<HTMLElement>(null);
  const [moved, setMoved] = useState({ way: 0, tab: false });
  useEffect(startHaptics, []);
  const onLogin = useCallback(() => setNeedLogin(true), []);
  const { doc, state, change: send, sync } = useSync(onLogin);
  const [undo, setUndo] = useState<Op | null>(null);
  useEffect(() => { const id = setTimeout(() => setUndo(null), 8000); return () => clearTimeout(id); }, [undo]);
  /** Anything removed can be brought back for 8 seconds. */
  const change = (ops: Op[]) => {
    const [{ p, v }] = ops, old = v === null && ops.length === 1 && p.length === 2 && REMOVABLE.includes(p[0]) && (doc as unknown as Record<string, Record<string, unknown>>)?.[p[0]]?.[p[1]];
    if (old) setUndo({ p, v: old });
    send(ops);
  };
  useEffect(() => { if (!start) navigator.serviceWorker?.register('/sw.js').catch(() => {}); }, [start]);

  useEffect(() => {
    const tick = () => { setToday(start?.today ?? todayLocal()); setHour(start?.hour ?? new Date().getHours()); };
    tick();
    const id = setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, [start?.today, start?.hour, setHour]);

  if (needLogin) return <Login onDone={() => { setNeedLogin(false); sync(); }} />;
  if (!doc || !today) {
    return <main className="gate"><p role="status">{state === 'offline' ? 'No connection. Open the planner again when you are online.' : 'Opening your planner'}</p></main>;
  }
  const props = { doc, today, change };
  const close = () => { setOpen(null); scrollTo(0, 0); };
  const onReview = (period: Period) => { setOpen({ view: 'review', period }); scrollTo(0, 0); };
  if (open?.view === 'focus' && focus) return <Focus run={focus} setRun={(r) => { setFocus(r); if (!r) close(); }} {...{ doc, change }} onClose={close} />;
  if (open?.view === 'review') return <Review {...props} p={open.period!} onClose={close} />;
  if (open?.view === 'nitnem' || open?.view === 'rehras' || open?.view === 'nightpaath') {
    const date = open.date!, log = doc.days[date] ?? {}, view = open.view;
    return view === 'nitnem'
      ? <Paath title="Nitnem" set={'nitnem' + date} steps={PAATH_PARTS.map(([id, name]) => ({ id, name, done: !!log.parts?.[id] }))}
          onDone={(id) => change([{ p: ['days', date, 'parts', id], v: true }])} onClose={close} />
      : <Paath title={view === 'rehras' ? 'Rehras Sahib' : 'Night paath'} set={view + date} steps={[{ id: view, name: view === 'rehras' ? 'Rehras Sahib' : 'Night paath', done: !!log[view] }]}
          onDone={() => change([{ p: ['days', date, view], v: true }])} onClose={close} />;
  }
  const page = pages[tab] ?? PAGES[tab]?.[0];
  const show = (t: Tab, p = pages[t] ?? PAGES[t]?.[0], at?: Period) => {
    const other = t !== tab, step = other ? TABS.indexOf(t) - TABS.indexOf(tab) : (PAGES[t]?.indexOf(p!) ?? 0) - (PAGES[t]?.indexOf(page!) ?? 0);
    if (!other && !step) return scrollTo({ top: 0, behavior: 'smooth' }); // tapping the open tab goes back to its top
    slideAway(other ? main.current : main.current!.querySelector('.page'), Math.sign(step));
    setMoved({ way: Math.sign(step), tab: other });
    if (!at) setReport(undefined);
    setTab(t); if (p) setPages({ ...pages, [t]: p }); scrollTo(0, 0);
  };
  return (
    <>
      <main className="view" key={tab} ref={main} style={{ '--way': moved.tab ? moved.way : 0, '--lag': moved.tab ? '.1s' : '0s' } as CSSProperties}>
        {PAGES[tab] && <header className="top"><h1 className="unseen">{tab}</h1><Pick className="pages" label={`${tab} pages`} options={PAGES[tab].map((p) => [p, p] as const)} value={page!} onPick={(p) => show(tab, p)} /></header>}
        <div className="page" key={page} style={{ '--way': moved.way, '--lag': moved.way ? '.1s' : '0s' } as CSSProperties}>
        {tab === 'Today' && <Today {...props} hour={hour} onReview={onReview} onCalendar={() => show('Plan', 'Calendar')} onFitness={() => show('Fitness', 'Training')} onIdeal={(at) => { setReport(at); show('Progress', 'Ideal', at); }} onPaath={(view) => setOpen({ view, date: today })}
          onFocus={(r) => { if (!focus) setFocus(r); setOpen({ view: 'focus' }); }} />}
        {page === 'Scores' && <Progress {...props} onReview={onReview} />}
        {page === 'Ideal' && <Ideal {...{ doc, today }} at={report} />}
        {page === 'Income' && <Money {...props} />}
        {page === 'Study' && <Cols><Topics {...props} /><Books {...props} /></Cols>}
        {page === 'Past' && <Past {...{ doc, today, onReview }} />}
        {page === 'Thoughts' && <Thoughts {...props} />}
        {page === 'Diary' && <Diary {...props} />}
        {page === 'Training' && <Fitness {...props} />}
        {page === 'Nutrition' && <Nutrition {...props} />}
        {page === 'Calendar' && <Calendar {...props} />}
        {page === 'Settings' && <Settings {...props} sync={sync} />}
        </div>
      </main>
      <div className="notes">
        {undo && <p className="toast" role="status">Removed.<button onClick={() => { send([undo]); setUndo(null); }}>Undo</button></p>}
        {state === 'offline' && <p className="toast" role="status">Not saved online yet. Your changes are kept on this device and will save later.</p>}
        {focus && <button className="resume" onClick={() => setOpen({ view: 'focus' })}>Focus timer {focus.startedAt ? 'running' : 'paused'}: {focus.name}</button>}
      </div>
      <nav aria-label="Sections" style={{ '--at': TABS.indexOf(tab) } as CSSProperties}>
        {TABS.map((t) => (
          <button key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => show(t)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[t]} /></svg>{t}
          </button>
        ))}
      </nav>
    </>
  );
}
