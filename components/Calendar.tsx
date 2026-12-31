'use client';
import { useState, type FormEvent } from 'react';
import { addDays, fmt, mondayOf, periodOf, rangeOf, shiftPeriod, shortDate } from '../lib/dates.ts';
import { allEvents, eventsOn, upcoming, type Listed } from '../lib/events.ts';
import { Cols, FormTop, Remove, newId, type ViewProps } from './ui.tsx';

const clock12 = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const when = (e: Listed, today: string) => [
  e.date === today ? 'Today' : e.date === addDays(today, 1) ? 'Tomorrow' : '',
  e.time ? clock12(e.time) : '', e.to && e.to !== e.date ? `until ${shortDate(e.to)}` : '', e.place ?? '',
].filter(Boolean).join(', ');

export function Agenda({ list, today, onRemove }: { list: Listed[]; today: string; onRemove?: (id: string) => void }) {
  return (
    <ul className="agenda">{list.map((e) => (
      <li key={e.id}>
        <time dateTime={e.date}><small>{fmt(e.date, { month: 'short' })}</small><b>{Number(e.date.slice(8))}</b><small>{fmt(e.date, { weekday: 'short' })}</small></time>
        <div><h3>{e.title}</h3>{when(e, today) && <p>{when(e, today)}</p>}</div>
        {onRemove && e.own && <Remove what={e.title} onClick={() => onRemove(e.id)} />}
      </li>))}</ul>
  );
}
export function AddEvent({ date, change, onDone }: { date: string; onDone: () => void } & Pick<ViewProps, 'change'>) {
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? '').trim();
    if (!get('title') || !get('date')) return;
    change([{ p: ['events', newId()], v: { title: get('title'), date: get('date'), ...(get('time') && { time: get('time') }), ...(get('place') && { place: get('place') }) } }]);
    onDone();
  };
  return (
    <form className="stack" onSubmit={save}>
      <FormTop title="Add appointment" onBack={onDone} />
      <label>Appointment<input name="title" maxLength={100} required autoComplete="off" /></label>
      <div className="two"><label>Date<input name="date" type="date" required defaultValue={date} /></label><label>Time<input name="time" type="time" /></label></div>
      <label>Place or link<input name="place" maxLength={200} autoComplete="off" /></label>
      <button className="main">Save appointment</button>
    </form>
  );
}

export function ComingUp({ doc, today, change, onCalendar }: ViewProps & { onCalendar: () => void }) {
  const [adding, setAdding] = useState(false);
  const next = upcoming(allEvents(doc, today), today, 3);
  if (adding) return <AddEvent {...{ date: today, change }} onDone={() => setAdding(false)} />;
  return <>
    {next.length ? <Agenda list={next} today={today} /> : <p>Nothing coming up.</p>}
    <div className="two"><button className="second" onClick={() => setAdding(true)}>Add</button><button className="second" onClick={onCalendar}>See month</button></div>
  </>;
}

export default function Calendar({ doc, today, change }: ViewProps) {
  const [day, setDay] = useState(today);
  const [adding, setAdding] = useState(false);
  const list = allEvents(doc, today);
  const month = periodOf('month', day);
  const cells = rangeOf(mondayOf(month.from), addDays(mondayOf(month.to), 6));
  const here = eventsOn(list, day);
  const move = (dir: 1 | -1) => { const m = shiftPeriod(month, dir); setDay(today >= m.from && today <= m.to ? today : m.from); };
  return (
    <Cols even><section className="glass">
      <div className="head"><button aria-label="Previous month" onClick={() => move(-1)}>‹</button><h3>{month.label}</h3><button aria-label="Next month" onClick={() => move(1)}>›</button></div>
      <div className="cal">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}
        {cells.map((d) => {
          const n = eventsOn(list, d).length;
          return d < month.from || d > month.to ? <i key={d} /> : (
            <button key={d} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} data-n={n > 0} onClick={() => { setDay(d); setAdding(false); }}
              aria-label={`${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${n} ${n === 1 ? 'appointment' : 'appointments'}`}>{Number(d.slice(8))}</button>);
        })}
      </div>
      </section><section className="glass">
      <h2>{fmt(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      {adding ? <AddEvent key={day} {...{ date: day, change }} onDone={() => setAdding(false)} /> : <>
        {here.length ? <Agenda list={here} today={today} onRemove={(id) => change([{ p: ['events', id], v: null }])} /> : <p>Nothing on this day.</p>}
        <button className="second" onClick={() => setAdding(true)}>Add appointment</button>
      </>}
      </section></Cols>
  );
}
