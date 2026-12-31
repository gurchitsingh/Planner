'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { activity } from '../lib/activity.ts';
import { fmt, weekday } from '../lib/dates.ts';
import Shades from './Shades.tsx';
import type { Doc } from '../lib/plan.ts';

/** The year in weeks, one column each, scrolled to today. */
export default function WeekMap({ doc, today }: { doc: Doc; today: string }) {
  const days = useMemo(() => activity(doc, '2027-01-01', '2027-12-31'), [doc]);
  const [pick, setPick] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const lead = (weekday('2027-01-01') + 6) % 7;
  useEffect(() => {
    const el = box.current, now = el?.querySelector<HTMLElement>('.now');
    if (el && now) el.scrollLeft = now.offsetLeft - el.clientWidth * 0.75;
  }, [today]);
  const shown = days.find((d) => d.date === (pick ?? today));
  const started = today >= '2027-01-01';
  return (
    <section className="glass">
      <div className="head"><h2>Activity</h2><p aria-live="polite">{shown ? `${pick ? fmt(shown.date, { day: 'numeric', month: 'short' }) : 'Today'}: ${shown.done} of ${shown.of} done` : started ? '' : 'Starts 1 January'}</p></div>
      <div className="weeks" ref={box} role="img" tabIndex={0} aria-label={`Activity in 2027: tasks finished on ${days.filter((d) => d.done).length} days so far.`}
        onClick={(e) => { const d = (e.target as HTMLElement).dataset.d; if (d) setPick(d === pick ? null : d); }}>
        {days.filter((d) => d.date.endsWith('-01')).map((d) => <small key={d.date} style={{ gridColumn: Math.floor((days.indexOf(d) + lead) / 7) + 1 }}>{fmt(d.date, { month: 'short' })}</small>)}
        {days.map((d, i) => <i key={d.date} data-d={d.date} data-level={d.level} className={d.date === pick ? 'pick' : d.date === today ? 'now' : undefined}
          style={{ gridColumn: Math.floor((i + lead) / 7) + 1, gridRow: ((i + lead) % 7) + 2 }} />)}
      </div>
      <Shades level={shown?.level} />
    </section>
  );
}
