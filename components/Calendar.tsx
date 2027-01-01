'use client';
import { useState, type FormEvent } from 'react';
import { addDays, daysUntil, fmt, mondayOf, periodOf, rangeOf, shiftPeriod, shortDate } from '../lib/dates.ts';
import { allEvents, eventsOn, comingUp, type Listed } from '../lib/events.ts';
import { settingsFor } from '../lib/plan.ts';
import { Cols, FormTop, Remove, newId, type ViewProps } from './ui.tsx';

const clock12 = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const when = (e: Listed, today: string) => [
  e.date === today ? 'Today' : e.date === addDays(today, 1) ? 'Tomorrow' : '',
  e.time ? clock12(e.time) : '', e.to && e.to !== e.date ? `until ${shortDate(e.to)}` : '', e.place ?? '',
].filter(Boolean).join(', ');

export function Agenda({ list, today, onEdit, onRemove, countdown }: { list: Listed[]; today: string; onEdit?: (e: Listed) => void; onRemove?: (id: string) => void; countdown?: boolean }) {
  return (
    <ul className="agenda">{list.map((e) => (
      <li key={e.id}>
        <time dateTime={e.date}><small>{fmt(e.date, { month: 'short' })}</small><b>{Number(e.date.slice(8))}</b><small>{fmt(e.date, { weekday: 'short' })}</small></time>
        <div><div className="appointment-title"><h3>{e.title}</h3>
          {onEdit && <button className="link" aria-label={`Edit ${e.title}`} onClick={() => onEdit(e)}>Edit</button>}
        </div>{when(e, today) && <p>{when(e, today)}</p>}
        {countdown && <span className="days-left">{e.date <= today ? 'Today' : daysUntil(today, e.date) === 1 ? '1 day left' : daysUntil(today, e.date) + ' days left'}</span>}
        {e.own && onRemove && <Remove what={e.title} onClick={() => onRemove(e.id)} />}</div>
      </li>))}</ul>
  );
}
export function EventForm({ date, event, change, onDone, onSaved }: { date: string; event?: Listed; onDone: () => void; onSaved?: (date: string) => void } & Pick<ViewProps, 'change'>) {
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? '').trim();
    if (!get('title') || !get('date')) return;
    // An end date earlier than the start would hide the event, so it is dropped.
    const to = get('to') > get('date') ? get('to') : '';
    change([{ p: ['events', event?.id ?? newId()], v: { title: get('title'), date: get('date'), ...(to && { to }), ...(get('time') && { time: get('time') }), ...(get('place') && { place: get('place') }) } }]);
    onSaved?.(get('date'));
    onDone();
  };
  return (
    <form className="stack" onSubmit={save}>
      <FormTop title={event ? 'Edit appointment' : 'Add appointment'} onBack={onDone} />
      <label>Appointment<input name="title" maxLength={100} required autoComplete="off" defaultValue={event?.title} /></label>
      <div className="two"><label>Date<input name="date" type="date" required defaultValue={date} /></label><label>Time<input name="time" type="time" defaultValue={event?.time} /></label></div>
      {event?.to && <label>Until<input name="to" type="date" defaultValue={event.to} /></label>}
      <label>Place or link<input name="place" maxLength={200} autoComplete="off" defaultValue={event?.place} /></label>
      <button className="main">{event ? 'Save changes' : 'Save appointment'}</button>
    </form>
  );
}

function ExamForm({ doc, today, change, event, close, onSaved }: ViewProps & { event: Listed; close: () => void; onSaved?: (date: string) => void }) {
    const cfa = event.id === 'cfa-exam';
    const save = (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const from = String(f.get('from')), to = String(f.get('to')), name = String(f.get('name')).trim();
      const settings = { ...settingsFor(doc, today) };
      if (cfa) settings.cfaExamDate = from;
      else {
        if (!name || to < from) return;
        settings.exams = { ...settings.exams, [event.id.slice(5)]: { name, from, to } };
      }
      change([{ p: ['settings', today], v: settings }]);
      onSaved?.(from);
      close();
    };
    return <form className="stack" onSubmit={save}>
      <FormTop title="Edit exam" onBack={close} />
      {cfa ? <h3>{event.title}</h3> : <label>Exam name<input name="name" required pattern=".*\S.*" maxLength={60} defaultValue={event.title} /></label>}
      <label>Date<input name="from" type="date" required defaultValue={event.date}
        onChange={e => { const end = e.target.form?.elements.namedItem('to') as HTMLInputElement | null; if (end) end.min = e.target.value; }} /></label>
      {!cfa && <label>Until<input name="to" type="date" required min={event.date} defaultValue={event.to} /></label>}
      <button className="main">Save changes</button>
    </form>;
  }
function CalendarEditor({ doc, today, change }: ViewProps) {
  const [open, setOpen] = useState(false);
  const [event, edit] = useState<Listed>();
  const close = () => edit(undefined);
  if (event?.own) return <EventForm date={event.date} event={event} change={change} onDone={close} />;
  if (event) return <ExamForm {...{ doc, today, change, event, close }} />;
  return <>
    <button className="second" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Done' : 'Edit calendar'}</button>
    {open && <Agenda list={allEvents(doc, today)} today={today} onEdit={edit} onRemove={id => change([{ p: ['events', id], v: null }])} />}
  </>;
}

export function ComingUp({ doc, today, change, onCalendar }: ViewProps & { onCalendar: () => void }) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Listed>();
  if (editing && !editing.own) return <ExamForm {...{ doc, today, change }} event={editing} close={() => setEditing(undefined)} />;
  if (adding || editing) return <EventForm date={editing?.date ?? today} event={editing} change={change}
    onDone={() => { setAdding(false); setEditing(undefined); }} />;
  const next = comingUp(allEvents(doc, today), today);
  return <>
    {next.length ? <Agenda countdown list={next} today={today} onEdit={setEditing} /> : <p>Nothing coming up.</p>}
    <div className="two"><button className="second" onClick={() => setAdding(true)}>Add</button><button className="second" onClick={onCalendar}>See month</button></div>
    <CalendarEditor {...{ doc, today, change }} />
  </>;
}

export default function Calendar({ doc, today, change }: ViewProps) {
  const [day, setDay] = useState(today);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Listed | null>(null);
  const list = allEvents(doc, today);
  const month = periodOf('month', day);
  const cells = rangeOf(mondayOf(month.from), addDays(mondayOf(month.to), 6));
  const here = eventsOn(list, day);
  const move = (dir: 1 | -1) => { const m = shiftPeriod(month, dir); setDay(today >= m.from && today <= m.to ? today : m.from); setAdding(false); setEditing(null); };
  return (
    <Cols even><section className="glass">
      <div className="head"><button aria-label="Previous month" onClick={() => move(-1)}>‹</button><h3>{month.label}</h3><button aria-label="Next month" onClick={() => move(1)}>›</button></div>
      <div className="cal">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}
        {cells.map((d) => {
          const n = eventsOn(list, d).length;
          return d < month.from || d > month.to ? <i key={d} /> : (
            <button key={d} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} data-n={n > 0} onClick={() => { setDay(d); setAdding(false); setEditing(null); }}
              aria-label={`${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${n} ${n === 1 ? 'appointment' : 'appointments'}`}>{Number(d.slice(8))}</button>);
        })}
      </div>
      <CalendarEditor {...{ doc, today, change }} />
      </section><section className="glass">
      <h2>{fmt(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      {editing && !editing.own ? <ExamForm {...{ doc, today, change }} event={editing} close={() => setEditing(null)} onSaved={setDay} /> : editing ? <EventForm key={editing.id} event={editing} date={editing.date} change={change} onSaved={setDay} onDone={() => setEditing(null)} />
        : adding ? <EventForm key={day} {...{ date: day, change }} onDone={() => setAdding(false)} /> : <>
        {here.length ? <Agenda list={here} today={today} onEdit={setEditing} onRemove={(id) => change([{ p: ['events', id], v: null }])} /> : <p>Nothing on this day.</p>}
        <button className="second" onClick={() => setAdding(true)}>Add appointment</button>
      </>}
      </section></Cols>
  );
}
