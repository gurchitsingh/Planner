'use client';
import Shades from './Shades.tsx';
import { useMemo, useState } from 'react';
import { fmt } from '../lib/dates.ts';
import { activity } from '../lib/activity.ts';
import type { Doc } from '../lib/plan.ts';

/** Every day of 2027. The more of a day's tasks are finished, the stronger its dot. */
export default function YearGrid({ doc, today }: { doc: Doc; today: string }) {
  const days = useMemo(() => activity(doc, '2027-01-01', '2027-12-31'), [doc]);
  const [pick, setPick] = useState<string | null>(null);
  const shown = days.find((d) => d.date === pick);
  const left = days.filter((d) => d.date > today).length;
  const active = days.filter((d) => d.done).length;
  return (
    <section className="glass year">
      <div className="head"><h2>Activity in 2027</h2><p aria-live="polite">{shown ? `${fmt(shown.date, { day: 'numeric', month: 'short' })}: ${shown.done} of ${shown.of} done` : `${left} days left`}</p></div>
      <div className="dots" role="img" aria-label={`Activity in 2027: tasks finished on ${active} days so far.`}
        onClick={(e) => { const d = (e.target as HTMLElement).dataset.d; if (d) setPick(d === pick ? null : d); }}>
        {days.map((d) => <i key={d.date} data-d={d.date} data-level={d.level} className={d.date === pick ? 'pick' : d.date === today ? 'now' : undefined} />)}
      </div>
      <Shades level={shown?.level} />
    </section>
  );
}
