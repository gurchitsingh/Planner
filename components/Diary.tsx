'use client';
import { Fragment, useEffect, useState } from 'react';
import { TINTS } from '../lib/colour.ts';
import { addDays, fmt } from '../lib/dates.ts';
import { useWide } from './device.ts';
import { useWay } from './motion.ts';
import { Cols, DayBar, Fold, Write, type ViewProps } from './ui.tsx';

export const PARTS = [
  ['happened', 'What happened today', 'Anything different from a normal day', TINTS.morning],
  ['learned', 'What I learned', 'From studying, work or people', TINTS.free],
  ['insight', 'My insight', 'Something you noticed or thought about', TINTS.night],
  ['calls', 'Cold calls', 'What worked, what to say differently next time', TINTS.evening],
] as const;

export default function Diary({ doc, today, change }: ViewProps) {
  const [date, setDate] = useState(today);
  useEffect(() => setDate(today), [today]);
  const wide = useWide();
  const way = useWay(Date.parse(date));
  const entry = doc.days[date]?.diary ?? {};
  const earlier = Object.keys(doc.days).filter((d) => d !== date && Object.keys(doc.days[d].diary ?? {}).length).sort().reverse();
  return (
    <>
      <DayBar {...{ date, today, setDate }} max={today} />
      <Cols near way={way}>{[PARTS.slice(0, 2), PARTS.slice(2)].map((half, h) => <Fragment key={h}>{half.map(([id, name, hint, colour], i) => (
        <Fold key={date + id + wide} colour={colour} title={name} meta={entry[id] ? 'Written' : ''} open={wide || h + i === 0}>
          <Write label={name} placeholder={hint} value={entry[id] ?? ''} onSave={(v) => change([{ p: ['days', date, 'diary', id], v }])} />
        </Fold>))}</Fragment>)}</Cols>
      {earlier.length > 0 && <Fold title="Earlier days" meta={String(earlier.length)}>
        <ul className="rows">{earlier.map((d) => (
          <li key={d}><details className="past"><summary><h3>{fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })}</h3>
            <span>{Object.values(doc.days[d].diary!)[0]}</span></summary>
            {PARTS.filter(([id]) => doc.days[d].diary![id]).map(([id, name]) => <div key={id}><h4>{name}</h4><p>{doc.days[d].diary![id]}</p></div>)}
            <button className="link" onClick={() => { setDate(d < addDays(today, 1) ? d : today); scrollTo(0, 0); }}>Change this day</button>
          </details></li>))}</ul>
      </Fold>}
    </>
  );
}
