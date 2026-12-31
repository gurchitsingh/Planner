'use client';
import { useState } from 'react';
import { addDays, fmt, periodOf, shiftPeriod, shortDate, type Period } from '../lib/dates.ts';
import { idealFor, idealScore, monthsOf, type Aim } from '../lib/ideal.ts';
import { dietFor } from '../lib/diet.ts';
import { settingsFor } from '../lib/plan.ts';
import { useWay } from './motion.ts';
import { Hero, Meter, Pick, Turning, num, ten, type ViewProps } from './ui.tsx';

const TYPES = [['month', 'Month'], ['quarter', '3 months'], ['half', '6 months']] as const;
type Type = (typeof TYPES)[number][0];
export const spanName = (p: Period) => (p.type === 'month' ? fmt(p.from, { month: 'long' }) : p.label);

/** The ideal month next to the real one, and the average of every three and six months. */
export default function Ideal({ doc, today, at }: Pick<ViewProps, 'doc' | 'today'> & { at?: Period }) {
  const start = settingsFor(doc, today).startDate, here = today < start ? start : today;
  const [p, setP] = useState(() => at ?? periodOf('month', here));
  const way = useWay(TYPES.findIndex(([t]) => t === p.type) * 1e14 + Date.parse(p.from));
  const { aims, running } = idealFor(doc, p, today);
  const diet = dietFor(doc, p, today);
  const score = idealScore(doc, p, today), single = p.type === 'month';
  const pickType = (t: Type) => setP(periodOf(t, here >= p.from && here <= p.to ? here : p.from));
  const ranked = aims.filter((a): a is Aim & { mark: number } => a.mark !== null).sort((a, b) => b.mark - a.mark);
  const first = ranked[0], last = ranked[ranked.length - 1];

  return (
    <>
      <Hero turn={p.key} value={score ?? 0} mark={ten(score)} unit={score !== null && today <= p.to ? 'out of 10 so far' : 'out of 10'} top={<>
        <Pick className="seg three" label="Period" options={TYPES} value={p.type as Type} onPick={pickType} />
        <div className="daybar"><button aria-label="Earlier" onClick={() => setP(shiftPeriod(p, -1))}>‹</button><Turning id={p.key} way={way}>{p.label}</Turning><button aria-label="Later" onClick={() => setP(shiftPeriod(p, 1))}>›</button></div></>}>
        {score === null
          ? <p>{p.to < start ? `Scores start ${shortDate(start)}` : `First score on ${shortDate(single ? addDays(p.from > start ? p.from : start, 1) : addDays(monthsOf(doc, p, today).find((m) => m.p.to >= start)!.p.to, 1))}`}</p>
          : first.mark > last.mark && <dl className="stats"><div><dd>{ten(first.mark)}</dd><dt>{first.name}, closest</dt></div><div><dd>{ten(last.mark)}</dd><dt>{last.name}, furthest</dt></div></dl>}
      </Hero>
      {!single && p.to >= start && (
        <section className="glass"><h2>Month by month</h2>
          <ul className="rows shelf">{monthsOf(doc, p, today).map((m) => (
            <li key={m.p.key}><button onClick={() => setP(m.p)}><b>{fmt(m.p.from, { month: 'long' })}{m.running && ' so far'}</b><strong>{ten(m.score)}</strong><Meter part={(m.score ?? 0) / 100} /></button></li>))}</ul>
        </section>
      )}
      {p.to >= start && (
        <section className="glass"><div className="head"><h2>Done and ideal</h2>{running && <p className="by-now">Ideal by today</p>}</div>
          <ul className="rows two-up aims">{aims.map((a) => (
            <li key={a.id}><b>{a.name}</b><strong>{ten(a.mark)}</strong><span>{num(a.done)} of {num(a.target)} {a.unit}</span>
              <span className="track"><Meter part={Math.min(1, a.done / a.target)} />{running && a.due > 0 && <i style={{ left: `${a.due * 100}%` }} />}</span></li>))}</ul>
        </section>
      )}
      {diet.score !== null && (
        <section className="glass"><div className="head"><h2>Food and sleep</h2><p>{ten(diet.score)} out of 10</p></div>
          <p>Food logged on {diet.logged} of {diet.of} days</p>
          <ul className="rows two-up aims">{diet.rows.map((r) => (
            <li key={r.id}><b>{r.name}</b><strong>{ten(r.mark)}</strong><span>{num(r.average, r.average < 10 ? 1 : 0)} {r.unit} a day, {r.limit ? 'limit' : 'ideal'} {num(r.target, r.target < 10 ? 1 : 0)}</span>
              <span className="track"><Meter part={Math.min(1, r.average / r.target)} /></span></li>))}</ul>
        </section>
      )}
    </>
  );
}
