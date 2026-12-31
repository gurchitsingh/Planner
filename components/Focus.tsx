'use client';
import { useEffect, useRef } from 'react';
import { TINTS, tint } from '../lib/colour.ts';
import { addDays, fmt, mondayOf, rangeOf } from '../lib/dates.ts';
import { REST, focusAt, fullTime, maxBreaks, type Session } from '../lib/focus.ts';
import { planFor, type Task } from '../lib/plan.ts';
import { clock, readyBell, ringBell, useAwake, useNow } from './device.ts';
import Dial from './Dial.tsx';
import { Back, Cols, Ring, hours, type ViewProps } from './ui.tsx';

export type FocusRun = { task: Task['id']; name: string; hours: boolean; date: string; /** Time on the clock, breaks included. */ used: number; startedAt: number | null } & Session;

const LAST = 'planner-focus-last', FIRST: Session = { length: 50, breaks: 0, rest: 5 };
/** The time and breaks used last on this phone. */
export const lastSession = (): Session => {
  try { return { ...FIRST, ...JSON.parse(localStorage.getItem(LAST) ?? '{}') }; } catch { return FIRST; }
};
const saveLast = ({ length, breaks, rest }: Session) => {
  try { localStorage.setItem(LAST, JSON.stringify({ length, breaks, rest })); } catch { /* storage is off: start from the usual time */ }
};
const Stepper = ({ label, less, more, value, min, max, step, onChange }: { label: string; less: string; more: string; value: number; min: number; max: number; step: number; onChange: (n: number) => void }) => (
  <div className="stepper"><span>{label}</span><span className="pill"><button aria-label={less} disabled={value <= min} onClick={() => onChange(value - step)}>−</button>
    <b aria-live="polite">{value}</b><button aria-label={more} disabled={value >= max} onClick={() => onChange(value + step)}>+</button></span></div>
);

/** You choose the study time and the breaks. Only study time is added to the task, taken from the clock and never more than you chose. */
export default function Focus({ run, setRun, doc, change, onClose }: { run: FocusRun; setRun: (r: FocusRun | null) => void; onClose: () => void } & Pick<ViewProps, 'doc' | 'change'>) {
  const on = run.startedAt !== null;
  const begun = on || run.used > 0;
  const now = useNow(on || !begun);
  const used = run.used + (on ? Math.max(0, now - run.startedAt!) : 0);
  const at = focusAt(run, used), studied = at.studied;
  const set = (s: Partial<Session>) => {
    const next = { ...run, ...s };
    next.breaks = Math.min(next.breaks, maxBreaks(next.length));
    setRun(next);
  };
  useAwake(on);

  const finish = () => {
    const minutes = Math.round(studied / 60000);
    if (minutes > 0) {
      const day = doc.days[run.date] ?? {};
      const ops = [{ p: ['days', run.date, 'focus', run.task], v: (day.focus?.[run.task] ?? 0) + minutes as unknown }];
      if (run.hours) ops.push({ p: ['days', run.date, run.task], v: Number(((Number(day[run.task]) || 0) + minutes / 60).toFixed(2)) });
      change(ops);
    }
    setRun(null);
  };
  useEffect(() => { if (on && at.done) { ringBell(); finish(); } }, [at.done]); // eslint-disable-line react-hooks/exhaustive-deps

  // The bell also rings when a break starts and when it ends.
  const phase = `${at.index}${at.onBreak}`, heard = useRef(phase);
  useEffect(() => { if (heard.current !== phase && on && !at.done) ringBell(); heard.current = phase; }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // This session counts straight away, so the totals move while you study.
  const week = rangeOf(mondayOf(run.date), addDays(mondayOf(run.date), 6)).map((d) => ({
    d, h: (run.hours ? Number(doc.days[d]?.[run.task]) || 0 : (doc.days[d]?.focus?.[run.task] ?? 0) / 60) + (d === run.date ? studied / 3600000 : 0),
  }));
  const top = Math.max(1, ...week.map((x) => x.h));
  const target = planFor(doc, run.date).tasks.find((t) => t.id === run.task)?.target;

  return (
    <div className="stage wide" role="dialog" aria-modal="true" aria-label="Focus timer">
      <div className="stage-top"><Back onClick={() => { if (!begun) setRun(null); onClose(); }} /></div>
      <Cols><div className="glass stage-mid" style={at.onBreak ? tint(TINTS.allday) : undefined}>
        <h1>{run.name}</h1>
        {doc.days[run.date]?.answers?.[run.task] && <p>{doc.days[run.date].answers![run.task]}</p>}
        {begun ? <Ring value={(at.left / at.span) * 100}><strong className={at.left > 6000000 ? 'clock long' : 'clock'} role="timer">{clock(at.left)}</strong><span>{!on ? 'paused' : at.onBreak ? 'of break left' : 'left'}</span></Ring>
          : <Dial value={run.length} onChange={(length) => set({ length })} />}
        {begun ? run.breaks > 0 && <p>{at.onBreak ? `Break ${at.index + 1} of ${run.breaks}` : `Part ${at.index + 1} of ${run.breaks + 1}`}</p> : <>
          <div className="breaks">
            <Stepper label="Breaks" less="Fewer breaks" more="More breaks" value={run.breaks} min={0} max={maxBreaks(run.length)} step={1} onChange={(breaks) => set({ breaks })} />
            {run.breaks > 0 && <Stepper label="Minutes each" less="Shorter breaks" more="Longer breaks" value={run.rest} {...REST} onChange={(rest) => set({ rest })} />}
          </div>
          <p>{run.breaks ? `${run.breaks + 1} parts of ${Number((run.length / (run.breaks + 1)).toFixed(1))} min. ` : ''}Ends at {new Date(now + fullTime(run) * 60000).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</p>
        </>}
        {on ? <button className="main" onClick={() => setRun({ ...run, used, startedAt: null })}>Pause</button>
          : <button className="main" onClick={() => { readyBell(); saveLast(run); setRun({ ...run, startedAt: Date.now() }); }}>{begun ? 'Carry on' : 'Start'}</button>}
        {at.onBreak && <button className="second" onClick={() => { readyBell(); setRun({ ...run, used: at.breakEnds, startedAt: Date.now() }); }}>Skip the rest of this break</button>}
        {begun && <button className="second" onClick={finish}>Finish and save the time</button>}
      </div>
      <section className="glass">
        <h2>{run.name} time</h2>
        <dl className="pair"><div><dd>{hours(week.find((x) => x.d === run.date)!.h)}</dd><dt>today{run.hours && target ? `, goal ${hours(target)}` : ''}</dt></div>
          <div><dd>{hours(week.reduce((n, x) => n + x.h, 0))}</dd><dt>this week</dt></div></dl>
        <ul className="week">{week.map((x) => <li key={x.d} data-now={x.d === run.date}><i><i style={{ height: `${(x.h / top) * 100}%` }} /></i><span>{fmt(x.d, { weekday: 'short' })}</span><b>{x.h ? Number(x.h.toFixed(1)) : '–'}</b></li>)}</ul>
      </section></Cols>
    </div>
  );
}
