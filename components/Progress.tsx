'use client';
import { useState, type CSSProperties } from 'react';
import { fmt, periodOf, rangeOf, shiftPeriod, shortDate, type Period, type PeriodType } from '../lib/dates.ts';
import { goalsOn } from '../lib/money.ts';
import { TINTS } from '../lib/colour.ts';
import { habitStreak } from '../lib/activity.ts';
import { dayScore, goalFraction, periodScore, planFor, settingsFor, type Doc, type Goal } from '../lib/plan.ts';
import { contentWeeks } from '../lib/content.ts';
import YearGrid from './YearGrid.tsx';
import { useWide } from './device.ts';
import { useWay } from './motion.ts';
import { Count, Fold, Hero, NumberBox, Pick, Ring, Turning, num, ten, type ViewProps } from './ui.tsx';

const TYPES: [PeriodType, string][] = [['week', 'Week'], ['month', 'Month'], ['quarter', '3 months'], ['year', 'Year']];
type Bar = { key: string; tick: string; name: string; value: number | null };

function barsFor(doc: Doc, p: Period, today: string): Bar[] {
  const start = settingsFor(doc, today).startDate;
  if (p.type === 'week' || p.type === 'month') {
    return rangeOf(p.from, p.to).map((d) => ({
      key: d, name: fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }) + (d === today ? ' so far' : ''),
      tick: p.type === 'week' ? fmt(d, { weekday: 'short' }) : [1, 8, 15, 22, 29].includes(Number(d.slice(8))) ? String(Number(d.slice(8))) : '',
      value: d >= start && d <= today ? dayScore(doc, d) : null,
    }));
  }
  const out: Bar[] = [];
  for (let q = periodOf(p.type === 'quarter' ? 'week' : 'month', p.from); q.from <= p.to; q = shiftPeriod(q, 1)) {
    out.push({
      key: q.key, name: p.type === 'quarter' ? `Week of ${shortDate(q.from)}` : q.label,
      tick: p.type === 'year' ? fmt(q.from, { month: 'narrow' }) : out.length % 4 === 0 ? shortDate(q.from) : '',
      value: periodScore(doc, q, today).average,
    });
  }
  return out;
}

function Chart({ bars, what }: { bars: Bar[]; what: string }) {
  const [pick, setPick] = useState<string | null>(null);
  const shown = bars.find((b) => b.key === pick);
  return (
    <figure className={bars.length === 7 ? 'glass chart wide' : 'glass chart'}>
      <figcaption>{shown ? <><b>{shown.value === null ? 'No score' : `${Math.round(shown.value)} points`}</b> {shown.name}</> : what}</figcaption>
      <div className="plot">
        <span className="grid" style={{ bottom: '100%' }}>100</span><span className="grid" style={{ bottom: '50%' }}>50</span>
        <div className="bars">{bars.map((b) => (
          <button key={b.key} aria-label={`${b.name}: ${b.value === null ? 'no score' : Math.round(b.value) + ' points'}`} aria-pressed={pick === b.key}
            onClick={() => setPick(pick === b.key ? null : b.key)} onPointerEnter={(e) => e.pointerType === 'mouse' && setPick(b.key)}>
            <i style={{ height: `${b.value ?? 0}%` }} />
          </button>
        ))}</div>
      </div>
      <div className="ticks" aria-hidden="true">{bars.map((b) => <span key={b.key}>{b.tick}</span>)}</div>
    </figure>
  );
}

/** Up to four even steps on the way to a goal. */
function milestones(g: Goal): number[] {
  const gap = g.target - g.start;
  const n = Number.isInteger(gap) && gap > 0 ? Math.min(4, gap) : 3;
  return Array.from({ length: n }, (_, i) => Number((g.start + (gap * (i + 1)) / n).toFixed(2)));
}

function Streaks({ doc, today, open }: Pick<ViewProps, 'doc' | 'today'> & { open: boolean }) {
  const tasks = planFor(doc, today).tasks, weeks = contentWeeks(doc, today);
  return (
    <Fold colour={TINTS.evening} title="Streaks" open={open}>
      <ul className="rows two-up">
        <li className="streak"><span>Weekly content</span><b>{weeks.now} {weeks.now === 1 ? 'week' : 'weeks'}</b><small>best {weeks.best}</small></li>
        {tasks.map((t) => {
        const s = habitStreak(doc, t.id, today);
        return <li key={t.id} className="streak"><span>{t.name}</span><b>{s.now} {s.now === 1 ? 'day' : 'days'}</b><small>best {s.best}</small></li>;
      })}</ul>
    </Fold>
  );
}

export default function Progress({ doc, today, change, onReview }: ViewProps & { onReview: (p: Period) => void }) {
  const start = settingsFor(doc, today).startDate;
  const [p, setP] = useState(() => periodOf('week', today));
  const s = periodScore(doc, p, today);
  const way = useWay(TYPES.findIndex(([t]) => t === p.type) * 1e14 + Date.parse(p.from));
  const wide = useWide();
  const year = p.type === 'year';
  const scores = rangeOf(p.from > start ? p.from : start, p.to < today ? p.to : today).filter((d) => d < today).map((d) => dayScore(doc, d));
  const strong = scores.filter((n) => n >= 70).length, best = Math.max(0, ...scores);
  const pickType = (t: PeriodType) => setP(periodOf(t, today >= p.from && today <= p.to ? (today < start && t === 'year' ? start : today) : p.from));
  const counted = Object.keys(doc.money ?? {}).length > 0;
  const goals = Object.entries(goalsOn(doc, today));

  return (
    <>
      <Hero turn={p.key} value={s.score ?? 0} mark={ten(s.score)} unit="out of 10" top={<>
        <Pick className="seg" label="Period" options={TYPES} value={p.type} onPick={pickType} />
        <div className="daybar"><button aria-label="Earlier" onClick={() => setP(shiftPeriod(p, -1))}>‹</button><Turning id={p.key} way={way}>{p.label}</Turning><button aria-label="Later" onClick={() => setP(shiftPeriod(p, 1))}>›</button></div></>}>
        {s.score === null
          ? <p>{p.to < start ? `Scores start ${shortDate(start)}` : p.from > today ? 'Not started yet' : 'Your first score comes tomorrow'}</p>
          : <dl className="stats">{year ? <><div><dd>{ten(s.average)}</dd><dt>daily average, 40%</dt></div><div><dd>{ten(s.goals)}</dd><dt>big goals, 60%</dt></div></>
              : <><div><dd><Count to={strong} /><small> of {s.days}</small></dd><dt>days at 70 or more</dt></div><div><dd><Count to={best} /></dd><dt>points on your best day</dt></div></>}</dl>}
        {(p.type === 'week' || p.type === 'month') && s.days > 0 && <button className="second" onClick={() => onReview(p)}>Review this {p.type}</button>}
      </Hero>
      <div className="board scores" style={{ '--way': way } as CSSProperties}>
      <div className="a"><Chart key={p.key} bars={barsFor(doc, p, today)} what={{ week: 'Points each day', month: 'Points each day', quarter: 'Average points each week', half: 'Average points each month', year: 'Average points each month' }[p.type]} /></div>
      {year && (
        <div className="wide"><Fold colour={TINTS.morning} title="2027 goals" open>
          <ul className="rows two-up">{goals.map(([id, g]) => (
            <li key={id} className="big">
              <Ring small value={goalFraction(g) * 100}><b>{Math.round(goalFraction(g) * 100)}%</b></Ring>
              <div><h3>{g.name}</h3>
                <div className="edit">
                  {g.unit === '₹' && <span>₹</span>}
                  {id === 'income' && counted ? <b>{num(g.current, 0)}</b> : <NumberBox label={`${g.name}, now`} value={g.current} onSave={(n) => change([{ p: ['goals', id, 'current'], v: n }])} />}
                  <span>of</span>
                  <NumberBox label={`${g.name}, goal`} value={g.target} onSave={(n) => change([{ p: ['goals', id, 'target'], v: n }])} />
                </div></div>
              <ul className="steps">{milestones(g).map((m) => <li key={m} data-on={g.current >= m}>{g.unit === '₹' ? '₹' : ''}{num(m, 2)}{g.unit === '%' ? '%' : ''}</li>)}</ul>
            </li>
          ))}</ul>
        </Fold></div>
      )}
      <div className="wide"><Streaks key={String(wide)} open={wide} doc={doc} today={today} /></div>
      <div className="b"><YearGrid doc={doc} today={today} /></div></div>
    </>
  );
}
