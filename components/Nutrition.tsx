'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { commas } from '../lib/commas.ts';
import { addDays, fmt, rangeOf } from '../lib/dates.ts';
import { targetsFor } from '../lib/diet.ts';
import { MACROS, MICROS, NUTRIENTS, type Food, type Nutrient } from '../lib/food.ts';
import { settingsFor } from '../lib/plan.ts';
import { DayBar, FormTop, Meter, NumberBox, Remove, Ring, num, typed, type ViewProps } from './ui.tsx';

type Draft = { date: string; food: Food; read: boolean; add?: boolean };
const FAILED = 'The PDF could not be read. Check your connection and try again.';

function Field({ n, value }: { n: Nutrient; value?: number }) {
  return <label className="line"><span>{n.name}<small>{n.unit}</small></span><input name={n.id} onChange={typed} inputMode="decimal" onFocus={(e) => e.target.select()} defaultValue={value === undefined ? '' : commas(String(value))} /></label>;
}

/** Calories, macros and micros for each day, read from a PDF or typed in. */
const bedtime = (wake: string, hours: number) => {
  const [h, m] = wake.split(':').map(Number), at = (((h * 60 + m - hours * 60) % 1440) + 1440) % 1440, hour = Math.floor(at / 60), min = Math.round(at % 60);
  return `${hour % 12 || 12}${min ? `:${String(min).padStart(2, '0')}` : ''} ${hour < 12 ? 'am' : 'pm'}`;
};

export default function Nutrition({ doc, today, change }: ViewProps) {
  const [date, setDate] = useState(today);
  useEffect(() => setDate(today), [today]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const all = doc.food ?? {}, food = all[date];
  const targets = targetsFor(doc, date);
  const { sleepTarget, wakeTime } = settingsFor(doc, date);
  const aim = new Map(targets?.aims.map((a) => [a.id, a]));
  const micros = MICROS.filter((n) => targets ? aim.has(n.id) : food?.[n.id] !== undefined);
  const slept = Number(doc.days[date]?.sleep) || 0;
  const left = (id: string, unit: string) => {
    const n = Math.round(aim.get(id)!.value - (food?.[id] ?? 0));
    return `${num(Math.abs(n), 0)} ${unit} ${n < 0 ? 'over' : 'left'}`;
  };
  const week = rangeOf(addDays(date, -6), date).map((d) => ({ d, kcal: all[d]?.kcal ?? 0 }));
  const seen = week.filter((x) => x.kcal), top = Math.max(1, ...week.map((x) => x.kcal));
  const open = (d: Draft | null) => { setDraft(d); setError(''); scrollTo(0, 0); };

  const add = async (file?: File) => {
    if (!file) return;
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/food', { method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: file });
      const b = await r.json();
      if (!r.ok) setError(b.error ?? FAILED);
      else open({ date: b.date && b.date <= today ? b.date : date, food: b.food, read: true });
    } catch { setError(FAILED); }
    setBusy(false);
  };
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), out: Food = {};
    for (const n of NUTRIENTS) {
      const raw = String(f.get(n.id) ?? '').trim().replace(/,/g, '');
      if (raw && !(Number(raw) >= 0)) return setError(`${n.name} needs a number.`);
      if (raw) out[n.id] = Number(raw);
    }
    if (!Object.keys(out).length) return setError('Fill in at least one number.');
    // what was just eaten goes on top of what the day already has
    if (draft!.add) for (const [k, v] of Object.entries(all[draft!.date] ?? {})) out[k] = Number(((out[k] ?? 0) + v).toFixed(2));
    change([{ p: ['food', draft!.date], v: out }]);
    setDate(draft!.date); open(null);
  };

  const body = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), kg = Number(f.get('weight')), cm = Number(f.get('height'));
    if (!(kg >= 30 && kg <= 250 && cm >= 120 && cm <= 230)) return setError('Enter weight in kg and height in cm.');
    setError('');
    change([{ p: ['fitness', today, 'weight'], v: kg }, { p: ['fitness', today, 'height'], v: cm }]);
  };

  if (draft) return (
    <form className="glass checkin" onSubmit={save}>
      <FormTop title={draft.read ? 'Check the numbers' : draft.add ? 'Add what I ate' : 'Change the numbers'} onBack={() => open(null)} />
      <label className="line">Date<input type="date" value={draft.date} max={today} onChange={(e) => e.target.value && setDraft({ ...draft, date: e.target.value })} /></label>
      {draft.read && all[draft.date] && <p>This replaces what you saved for this day.</p>}
      {MACROS.map((n) => <Field key={n.id} n={n} value={draft.food[n.id]} />)}
      <h3 className="part">Micros</h3>
      {MICROS.map((n) => <Field key={n.id} n={n} value={draft.food[n.id]} />)}
      <p role="alert" className="error">{error}</p>
      <button className="main">Save</button>
      {!draft.read && !draft.add && food && <Remove big what="this day" onClick={() => { change([{ p: ['food', date], v: null }]); open(null); }} />}
    </form>
  );
  return (
    <>
      <DayBar {...{ date, today, setDate }} max={today} />
      <div className="board fit">
        {!targets && <div className="wide"><form className="glass centered" onSubmit={body}>
          <h2>Set your daily targets</h2>
          <label className="line"><span>Weight<small>kg</small></span><input name="weight" inputMode="decimal" /></label>
          <label className="line"><span>Height<small>cm</small></span><input name="height" inputMode="decimal" /></label>
          <p role="alert" className="error">{error}</p>
          <button className="main">Show my targets</button>
        </form></div>}
        <div className="a"><section className="glass centered food">
          <h2>Calories</h2>
          {aim.has('kcal')
            ? <><Ring value={((food?.kcal ?? 0) / aim.get('kcal')!.value) * 100}><strong className="kcal">{num(food?.kcal ?? 0, 0)}</strong><span>of {num(aim.get('kcal')!.value, 0)}</span></Ring><p className={(food?.kcal ?? 0) > aim.get('kcal')!.value ? 'of above' : 'of'}>{left('kcal', 'kcal')}</p></>
            : <p className="kcal">{food?.kcal === undefined ? '–' : num(food.kcal, 0)}</p>}
          <dl className="macros">{MACROS.slice(1).map((n) => <div key={n.id}><dd>{food?.[n.id] === undefined ? '–' : `${num(food[n.id])} g`}</dd><dt>{n.name}{aim.has(n.id) && <small>{left(n.id, 'g')}</small>}</dt></div>)}</dl>
          <p role="alert" className="error">{targets ? error : ''}</p>
          <label className={food ? 'second file' : 'main file'} aria-busy={busy}>{busy ? 'Reading your PDF' : 'Add a PDF'}<input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={(e) => { void add(e.target.files?.[0]); e.target.value = ''; }} /></label>
          <button className="second" onClick={() => open({ date, food: {}, read: false, add: true })}>Add what I ate</button>
          {food && <button className="second" onClick={() => open({ date, food, read: false })}>Change the numbers</button>}
        </section></div>
        <div className="b">
          <section className="glass centered sleep">
            <h2>Sleep</h2>
            <div className="edit"><NumberBox label="Hours slept" value={slept || undefined} empty onSave={(v) => change([{ p: ['days', date, 'sleep'], v: v === null ? null : Math.min(24, v) }])} /><span>of {sleepTarget} h</span></div>
            <Meter part={Math.min(1, slept / sleepTarget)} />
            <p>Asleep by {bedtime(wakeTime, sleepTarget)} for a {wakeTime.replace(/^0/, '')} wake-up</p>
          </section>
          <section className="glass">
            <div className="head"><h2>Last 7 days</h2>{seen.length > 0 && <p>{num(seen.reduce((n, x) => n + x.kcal, 0) / seen.length, 0)} a day</p>}</div>
            <ul className="week kcals">{week.map((x) => <li key={x.d} data-now={x.d === date}><i><i style={{ height: `${(x.kcal / top) * 100}%` }} /></i><span>{fmt(x.d, { weekday: 'short' })}</span><b>{x.kcal ? num(x.kcal, 0) : '–'}</b></li>)}</ul>
          </section>
          {targets && targets.weight > targets.goalWeight && <section className="glass centered"><h2>Weight</h2><p>{num(targets.weight)} kg now, {targets.goalWeight} kg to reach</p></section>}
        </div>
        {micros.length > 0 && <div className="wide"><section className="glass"><h2>Micros</h2>
          <ul className="rows two-up">{micros.map((n) => { const a = aim.get(n.id); return (
            <li key={n.id} className="line"><span>{n.name}{a && <small>{food?.[n.id] !== undefined && food[n.id] > a.value ? `over ${num(a.value)}` : `${num(a.value - (food?.[n.id] ?? 0))} ${a.limit ? 'more allowed' : 'left'}`}</small>}</span><b>{food?.[n.id] === undefined ? '–' : `${num(food[n.id], 2)} ${n.unit}`}</b></li>); })}</ul></section></div>}
      </div>
    </>
  );
}
