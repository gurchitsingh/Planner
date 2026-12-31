'use client';
import { useState, type FormEvent } from 'react';
import { TINTS, tint } from '../lib/colour.ts';
import { commas } from '../lib/commas.ts';
import { fmt, periodOf, rangeOf, shortDate } from '../lib/dates.ts';
import { canRestart, incomeIn, type Job } from '../lib/money.ts';
import { Cols, FormTop, Meter, NumberBox, Pick, Remove, newId, num, typed, type ViewProps } from './ui.tsx';

const rupees = (n: number) => `₹${num(n, 0)}`;
const HOW_OFTEN = [['once', 'One-time'], ['monthly', 'Every month']] as const;
const nth = (d: string) => { const n = Number(d.slice(8)); return n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'); };
const when = (j: Job) => !j.monthly ? `One-time, ${shortDate(j.date)}` : j.ended ? `Monthly, stopped ${shortDate(j.ended)}` : `Monthly, on the ${nth(j.date)}`;

function JobForm({ id, old, today, change, onDone }: Pick<ViewProps, 'today' | 'change'> & { id: string; old?: Job; onDone: () => void }) {
  const [monthly, setMonthly] = useState(!!old?.monthly);
  const [error, setError] = useState('');
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? '').trim();
    const amount = Number(get('amount').replace(/[₹,\s]/g, ''));
    if (!get('job') || !get('client') || !get('date')) return setError('Fill in the job, the client and the date.');
    if (!Number.isFinite(amount) || amount <= 0) return setError('The amount needs to be a number above 0.');
    const job: Job = { job: get('job'), client: get('client'), amount, date: get('date'), ...(monthly && { monthly, ...(old?.ended && { ended: old.ended }) }) };
    change([{ p: ['money', id], v: job }]);
    onDone();
  };
  return (
    <form className="stack" onSubmit={save} noValidate>
      <FormTop title={old ? 'Edit income' : 'Add income'} onBack={onDone} />
      <label>What was the job?<input name="job" defaultValue={old?.job} maxLength={100} autoComplete="off" /></label>
      <label>Client name<input name="client" defaultValue={old?.client} maxLength={100} autoComplete="off" /></label>
      <div className="two"><label>{monthly ? 'Amount a month, ₹' : 'Amount, ₹'}<input name="amount" defaultValue={commas(String(old?.amount ?? ''))} onChange={typed} inputMode="decimal" autoComplete="off" /></label>
        <label>{monthly ? 'First paid on' : 'Paid on'}<input name="date" type="date" defaultValue={old?.date ?? today} /></label></div>
      <Pick className="seg half" label="How often" options={HOW_OFTEN} value={monthly ? 'monthly' : 'once'} onPick={(v) => setMonthly(v === 'monthly')} />
      <p role="alert" className="error">{error}</p>
      <button className="main">Save income</button>
      {old && <Remove big what="this income" onClick={() => { change([{ p: ['money', id], v: null }]); onDone(); }} />}
    </form>
  );
}

/** What each job brought in, and what to expect by the end of the month and the year. */
export default function Money({ doc, today, change }: ViewProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const edit = (id: string | null) => { setEditing(id); scrollTo(0, 0); };
  const jobs = Object.entries(doc.money ?? {}).sort(([, a], [, b]) => Number(!!b.monthly && !b.ended) - Number(!!a.monthly && !a.ended) || b.date.localeCompare(a.date));
  const month = periodOf('month', today), year = periodOf('year', today);
  const months = [...new Set(rangeOf(year.from, year.to).map((d) => d.slice(0, 7)))].map((m) => ({ m, ...incomeIn(doc, m + '-01', periodOf('month', m + '-01').to, today) }));
  const top = Math.max(1, ...months.map((x) => x.expected));
  const shown = months.find((x) => x.m === pick);
  const Sum = ({ from, to }: { from: string; to: string }) => {
    const s = incomeIn(doc, from, to, today);
    return <div><dt>By {shortDate(to)}</dt><dd>{rupees(s.expected)}</dd><dt>{rupees(s.received)} received</dt></div>;
  };
  if (editing) return <section className="glass money form" style={tint(TINTS.allday)}><JobForm key={editing} id={editing} old={doc.money?.[editing]} {...{ today, change }} onDone={() => edit(null)} /></section>;
  const goal = doc.goals.income, thisMonth = incomeIn(doc, month.from, month.to, today);
  return (
    <Cols even><section className="glass money centered" style={tint(TINTS.allday)}>
      <h2>Expected income</h2>
      <dl className="pair"><Sum from={month.from} to={month.to} /><Sum from={year.from} to={year.to} /></dl>
      <div className="aim"><div className="edit"><span>Monthly target ₹</span><NumberBox label="Monthly income target" value={goal.target} onSave={(n) => n && change([{ p: ['goals', 'income', 'target'], v: n }])} /></div>
        <Meter part={Math.min(1, thisMonth.expected / goal.target)} />
        <p>{thisMonth.expected >= goal.target ? 'Target reached' : `${rupees(goal.target - thisMonth.expected)} to go`}</p></div>
          <figure>
            <div className="months">{months.map((x) => (
              <button key={x.m} aria-pressed={x.m === pick} onClick={() => setPick(x.m === pick ? null : x.m)} aria-label={`${fmt(x.m + '-01', { month: 'long' })}: ${rupees(x.expected)} expected, ${rupees(x.received)} received`}>
                <i style={{ height: `${(x.expected / top) * 100}%` }}><i style={{ height: x.expected ? `${(x.received / x.expected) * 100}%` : 0 }} /></i><span data-now={x.m === month.from.slice(0, 7)}>{fmt(x.m + '-01', { month: 'narrow' })}</span></button>))}</div>
            <figcaption aria-live="polite">{shown ? <><b>{fmt(shown.m + '-01', { month: 'long' })}: {rupees(shown.expected)}</b> expected, {rupees(shown.received)} received</> : ''}</figcaption>
          </figure>
    </section>
    <section className="glass money" style={tint(TINTS.allday)}>
      <h2>Jobs</h2>
      <button className="second" onClick={() => edit(newId())}>Add income</button>
          <ul className="jobs">{jobs.map(([id, j]) => (
            <li key={id}><div><h3>{j.job}</h3><p>{j.client}</p><p>{when(j)}</p></div>
              <div><b>{rupees(j.amount)}</b>
                {j.monthly && !j.ended && <button className="link" aria-label={`Stop ${j.job}`} onClick={() => change([{ p: ['money', id, 'ended'], v: today }])}>Stop</button>}
                {canRestart(j, today) && <button className="link" aria-label={`Start ${j.job} again`} onClick={() => change([{ p: ['money', id, 'ended'], v: null }])}>Start again</button>}
                <button className="link" aria-label={`Edit ${j.job}`} onClick={() => edit(id)}>Edit</button></div></li>))}</ul>
    </section></Cols>
  );
}
