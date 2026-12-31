'use client';
import { useState, type FormEvent } from 'react';
import { commas } from '../lib/commas.ts';
import { fmt } from '../lib/dates.ts';
import { monthUpdate, standing } from '../lib/gym.ts';
import { MEASURES, fitnessRating, latest, rate, type Measure } from '../lib/plan.ts';
import { Fold, FormTop, NumberBox, Ring, num, typed, type ViewProps } from './ui.tsx';
import Workouts, { Days } from './Workouts.tsx';
import { useWide } from './device.ts';

function Item({ m, doc, change }: { m: Measure } & Pick<ViewProps, 'doc' | 'change'>) {
  const now = latest(doc, m.id);
  const r = now && rate(doc, m, now.value);
  const history = Object.keys(doc.fitness).filter((d) => doc.fitness[d][m.id] !== undefined).sort().reverse();
  const scale = doc.scales[m.id] ?? { one: m.one ?? 0, ten: m.ten ?? 0 };
  const rated = m.one !== undefined;
  const gap = now && history[1] ? now.value - doc.fitness[history[1]][m.id] : 0;
  return (
    <li><details className="measure">
      <summary>
        <h3>{m.name}</h3>
        <span>{now ? `${num(now.value, 2)} ${m.unit}` : 'Not measured'}{gap !== 0 && <small>{gap > 0 ? '+' : '−'}{num(Math.abs(gap), 2)}</small>}</span>
        {r !== null && <Ring small value={r * 10}><b>{r.toFixed(1)}</b></Ring>}
      </summary>
      {history.length > 0 && <table><thead><tr><th>Date</th><th>{m.unit}</th>{rated && <th>Rating</th>}</tr></thead><tbody>
        {history.map((d) => <tr key={d}><td>{fmt(d, { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>{num(doc.fitness[d][m.id], 2)}</td>{rated && <td>{rate(doc, m, doc.fitness[d][m.id])?.toFixed(1)}</td>}</tr>)}
      </tbody></table>}
      {rated && m.id !== 'physique' && (
        <div className="edit">
          <NumberBox label={`${m.name}: value rated 1`} value={scale.one} onSave={(n) => change([{ p: ['scales', m.id], v: { ...scale, one: n } }])} /><span>rates 1,</span>
          <NumberBox label={`${m.name}: value rated 10`} value={scale.ten} onSave={(n) => change([{ p: ['scales', m.id], v: { ...scale, ten: n } }])} /><span>rates 10</span>
        </div>
      )}
    </details></li>
  );
}

export default function Fitness({ doc, today, change }: ViewProps) {
  const dates = Object.keys(doc.fitness).filter((d) => Object.keys(doc.fitness[d]).length).sort();
  const wide = useWide();
  const [adding, setAdding] = useState(false);
  const [date, setDate] = useState(today);
  const [error, setError] = useState('');
  const overall = fitnessRating(doc);
  const last = standing(doc, date);
  const update = monthUpdate(doc, today);

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const ops = [];
    for (const m of MEASURES) {
      const raw = String(f.get(m.id) ?? '').trim().replace(/,/g, '');
      const n = Number(raw);
      if (raw && (!Number.isFinite(n) || n < 0)) return setError(`${m.name} needs a number.`);
      const old = doc.fitness[date]?.[m.id];
      if (raw ? n !== old : old !== undefined) ops.push({ p: ['fitness', date, m.id], v: raw ? n : null });
    }
    if (!MEASURES.some((m) => String(f.get(m.id) ?? '').trim())) return setError('Fill in at least one measure.');
    if (ops.length) change(ops); setError(''); setAdding(false); scrollTo(0, 0);
  };
  return (
    <>
      {!adding && <div className="board fit training"><div className="a"><Workouts {...{ doc, today, change }} /></div><div className="wide"><Days {...{ doc, today, change }} /></div><div className="b"><section className="glass centered">
        <h2>{dates.length ? 'Monthly fitness update' : 'Your fitness baseline'}</h2>
        {overall !== null && <div className="score"><Ring value={overall * 10}><strong>{overall.toFixed(1)}</strong><span className="unseen">out of 10</span></Ring></div>}
        <button className={update.due || !dates.length ? 'main' : 'second'} onClick={() => { setDate(today); setAdding(true); scrollTo(0, 0); }}>{dates.length ? 'Add update' : 'Add baseline'}</button>
      </section></div>
      {dates.length > 0 && <div className="wide"><Fold key={String(wide)} open={wide} title="Measures"><ul className="rows two-up">{MEASURES.map((m) => <Item key={m.id} {...{ m, doc, change }} />)}</ul></Fold></div>}</div>}
      {adding && (
        <form className="glass checkin" onSubmit={save} key={date}>
          <FormTop title={dates.length ? 'Fitness update' : 'Your baseline'} onBack={() => { setAdding(false); scrollTo(0, 0); }} />
          <label className="line">Date<input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
          {MEASURES.map((m) => <label className="line" key={m.id}><span>{m.name}<small>{m.unit}</small></span><input name={m.id} onChange={typed} inputMode="decimal" onFocus={(e) => e.target.select()} defaultValue={commas(String(last[m.id]?.value ?? ''))} /></label>)}
          <p role="alert" className="error">{error}</p>
          <button className="main">Save</button>
        </form>
      )}
    </>
  );
}
