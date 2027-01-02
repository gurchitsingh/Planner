'use client';
import { useState, type FormEvent } from 'react';
import { TINTS } from '../lib/colour.ts';

import { WATER_GOAL_ML, waterTotal, bookFor, reading, readingBonus, screenCost, screenLimit } from '../lib/extras.ts';
import { baseScore, settingsFor } from '../lib/plan.ts';
import { Fold, Meter, NumberBox, hours, newId, num, Remove, typed, type ViewProps } from './ui.tsx';

type Props = Pick<ViewProps, 'doc' | 'change'> & { date: string; locked: boolean };
const TickIcon = ({ done, part }: { done: boolean; part: number }) => (
    <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" />
      <circle className="part" cx="16" cy="16" r="13" pathLength="100" strokeDasharray="100 100" strokeDashoffset={100 - Math.min(Math.max(part, 0), 1) * 100} transform="rotate(-90 16 16)" />
      {done && <path d="M10 16.5l4.2 4.2L22.5 12" />}</svg>
);
const Tick = ({ name, done, part = 0, disabled, onClick }: { name: string; done: boolean; part?: number; disabled: boolean; onClick: () => void }) => (
  <button className="tick" role="checkbox" aria-checked={done ? true : part > 0 ? 'mixed' : false} aria-label={name} disabled={disabled} onClick={onClick}>
    <TickIcon done={done} part={part} /></button>
);

export function AddBook({ date, change }: Pick<Props, 'date' | 'change'>) {
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), title = String(f.get('title')).trim(), pages = Math.round(Number(String(f.get('pages')).replace(/,/g, '')));
    if (!title || !(pages > 0)) return;
    change([{ p: ['books', newId()], v: { title, pages, added: date } }]);
    e.currentTarget.reset();
  };
  return (
    <form className="add book" onSubmit={save}>
      <label>Book name<input name="title" maxLength={140} required autoComplete="off" /></label>
      <label>Pages<input name="pages" onChange={typed} inputMode="numeric" pattern="[0-9,]*" required autoComplete="off" /></label>
      <button className="second">Add book</button>
    </form>
  );
}

type Medium = 'Book' | 'X' | 'Podcast';

function MediaLog({ doc, date, change, locked, kind }: Props & { kind: 'X' | 'Podcast' }) {
  const [title, setTitle] = useState('');
  const history = Object.entries(doc.days).filter(([d]) => d <= date).sort(([a], [b]) => b.localeCompare(a))
    .flatMap(([day, log]) => Object.entries(log.media ?? {}).filter(([, e]) => e.kind === kind).map(([id, e]) => ({ ...e, day, id })));
  const matching = history.filter(e => e.title.toLowerCase() === title.trim().toLowerCase());
  const listened = matching.reduce((n, e) => n + e.minutes, 0);
  const podcast = kind === 'Podcast';
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), minutes = Number(f.get('minutes')), duration = Number(f.get('duration'));
    if (locked || !title.trim() || minutes <= 0) return;
    if (podcast && minutes + listened > duration) {
      const input = e.currentTarget.elements.namedItem('minutes') as HTMLInputElement;
      input.setCustomValidity('Logged minutes would exceed the episode duration. Check both numbers.');
      input.reportValidity(); input.setCustomValidity(''); return;
    }
    change([{ p: ['days', date, 'media', newId()], v: { kind, title: title.trim(), minutes, ...(podcast && { duration }) } }]);
    e.currentTarget.reset(); setTitle('');
  };
  return <>
    {!locked && <form className="stack" onSubmit={save}>
      <label>{podcast ? 'Podcast or episode name' : 'X article name'}<input list="night-media-titles" maxLength={140} required value={title} onChange={e => setTitle(e.target.value)} /></label>
      <datalist id="night-media-titles">{[...new Set(history.map(e => e.title))].map(t => <option key={t} value={t} />)}</datalist>
      {podcast && <label>Total episode duration (min)<input key={matching[0]?.id ?? 'new'} name="duration" type="number" min="1" required defaultValue={matching[0]?.duration} /></label>}
      {matching.length > 0 && <p>{listened} min previously logged for this {podcast ? 'episode' : 'article'}.</p>}
      <label>{podcast ? 'Minutes listened this session' : 'Minutes read this session'}<input name="minutes" type="number" min="1" required /></label>
      <button className="second">Save session</button>
    </form>}
    {history.length > 0 && <details className="media-history"><summary>{kind} history · {history.reduce((n, e) => n + e.minutes, 0)} min</summary>
      {history.map(e => <p key={e.day + e.id}><b>{e.title}</b> · {e.minutes} min{podcast && ` of ${e.duration} min`} · {e.day}
        {!locked && e.day === date && <Remove what={e.title} onClick={() => change([{ p: ['days', date, 'media', e.id], v: null }])} />}</p>)}
    </details>}
  </>;
}

export function ReadingRow({ doc, date, change, locked }: Props) {
  const entries = Object.values(doc.days[date]?.media ?? {});
  const [medium, choose] = useState<Medium>(entries.at(-1)?.kind ?? 'Book');
  const r = bookFor(doc, date), points = settingsFor(doc, date).readPoints;
  const set = (n: number) => change([{ p: ['days', date, 'read', r!.id], v: Math.min(r!.pages - r!.before, Math.max(0, n)) || null }]);
  const done = entries.length > 0 || !!r && r.goal > 0 && r.today >= Math.min(8, r.goal);
  return (
    <li className={done ? 'row done' : 'row'}>
      <Tick name="Read before sleep" done={done} part={r ? r.today / Math.max(1, r.goal) : 0} disabled={locked || !r || medium !== 'Book' || entries.length > 0} onClick={() => set(done ? 0 : r!.goal)} />
      <div className="what"><h3>Read before sleep</h3>
        <label className="night-format">Activity<select value={medium} onChange={e => choose(e.target.value as Medium)}>
          <option>Book</option><option>X</option><option>Podcast</option>
        </select></label>
        {medium !== 'Book' ? <MediaLog key={medium + date} {...{ doc, date, change, locked, kind: medium }} /> : !r ? !locked && <AddBook {...{ date, change }} /> : <>
          <p className="say">{r.title}</p>
          <p>{r.left === 0 ? `Finished, all ${num(r.pages)} pages.` : r.today ? `Page ${num(r.before + r.today)} of ${num(r.pages)}` : `Tonight: pages ${num(r.before + 1)} to ${num(r.before + r.goal)} of ${num(r.pages)}`}</p>
          <div className="stepper"><span className="pill"><button aria-label="Fewer pages" disabled={locked || !r.today} onClick={() => set(r.today - 1)}>âˆ’</button>
            <NumberBox label="Pages read" value={r.today} onSave={(n) => set(n ?? 0)} /><button aria-label="More pages" disabled={locked || !r.left} onClick={() => set(r.today + 1)}>+</button></span><span>of {r.goal} pages</span></div></>}
      </div>
      <p className="pts"><b>+{num(readingBonus(doc, date))}</b> of {points}</p>
    </li>
  );
}

export function WaterRow({ doc, date, change, locked, points }: Props & { points?: number }) {
  const [editing, setEditing] = useState(false);
  const total = waterTotal(doc, date), done = total >= WATER_GOAL_ML;
  const label = (total / 1000).toLocaleString() + ' L of 3 L';
  const finish = (input: HTMLInputElement) => {
    const ml = input.valueAsNumber;
    if (!locked && input.validity.valid && Number.isSafeInteger(ml) && ml !== total)
      change([{ p: ['days', date, 'water'], v: { [newId()]: ml } }]);
    setEditing(false);
  };
  return <li className={done ? 'row done' : 'row'}>
    <span className="tick" role="progressbar" aria-label="Water intake" aria-valuemin={0} aria-valuemax={WATER_GOAL_ML}
      aria-valuenow={Math.min(total, WATER_GOAL_ML)} aria-valuetext={label}>
      <TickIcon done={done} part={Math.min(total / WATER_GOAL_ML, 1)} />
    </span>
    <div className="what"><h3>Water intake</h3>{points !== undefined && <p className="pts"><b>{num(Math.min(total / WATER_GOAL_ML, 1) * points)}</b> of {points}</p>}<div className="water-amount">
      {editing ? <label><input type="number" inputMode="numeric" aria-label="Daily water total in milliliters" min="0" step="1" required autoFocus
        defaultValue={total} onFocus={e => e.target.select()} onBlur={e => finish(e.currentTarget)}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setEditing(false); }} /> ml</label>
        : <button disabled={locked} aria-label={`Edit water intake, ${total} milliliters`} onClick={() => setEditing(true)}>{(total / 1000).toLocaleString()} L</button>}
      <span>of 3 L</span></div></div>
    <span className="water-level" aria-hidden="true">
      <i style={{ height: Math.min(total / WATER_GOAL_ML * 100, 100) + '%' }} />
      <b>{Math.min(100, Math.floor(total / WATER_GOAL_ML * 100))}%</b>
    </span>
    <div className="water-buttons">{[500, 750, 1000].map(ml => <button key={ml} className="second" disabled={locked}
      onClick={() => change([{ p: ['days', date, 'water', newId()], v: ml }])}>
      {ml === 1000 ? '+1 L' : '+' + ml + ' ml'}
    </button>)}</div>
  </li>;
}

export function ScreenRow({ doc, date, change, locked }: Props) {
  const v = doc.days[date]?.screen, earned = baseScore(doc, date), cost = screenCost(doc, date, earned);
  const total = Math.round((v ?? 0) * 60), h = Math.floor(total / 60), m = total % 60;
  const set = (hh: number, mm: number) => change([{ p: ['days', date, 'screen'], v: Math.min(24, hh + Math.min(59, mm) / 60) }]);
  return (
    <li className={v !== undefined ? 'row done' : 'row'}>
      <Tick name="Screen time entered" done={v !== undefined} disabled={locked} onClick={() => change([{ p: ['days', date, 'screen'], v: v === undefined ? 0 : null }])} />
      <div className="what"><h3>Screen time</h3>
        {cost > 0 && <p>{hours(v! - screenLimit(doc, date, earned))} over the limit</p>}
        <div className="stepper hm"><NumberBox label="Screen time, hours" value={v === undefined ? undefined : h} onSave={(n) => set(Math.floor(n ?? 0), m)} /><span>h</span>
          <NumberBox label="Screen time, minutes" value={v === undefined ? undefined : m} onSave={(n) => set(h, Math.round(n ?? 0))} /><span>min</span></div>
        <p>Free up to {hours(screenLimit(doc, date, earned))}</p>
      </div>
      <p className="pts"><b>{cost ? `âˆ’${num(cost)}` : '0'}</b></p>
    </li>
  );
}

export function Books({ doc, today, change }: ViewProps) {
  const list = Object.entries(doc.books ?? {}).sort((a, b) => b[1].added.localeCompare(a[1].added)).map(([id]) => reading(doc, id, today));
  const finished = list.filter((r) => !r.left).length;
  return (
    <Fold colour={TINTS.night} open title="Books" meta={list.length ? `${finished} finished` : 'None yet'}>
      {list.length > 0 && <ul className="rows">{list.map((r) => (
        <li key={r.id} className="goal"><h3>{r.title}</h3>
          <div className="edit"><span>{r.left ? `${num(r.pages - r.left)} of ${num(r.pages)} pages` : `Finished, ${num(r.pages)} pages`}</span>
            <Remove what={r.title} onClick={() => change([{ p: ['books', r.id], v: null }])} /></div>
          <Meter part={(r.pages - r.left) / r.pages} /></li>))}</ul>}
      <AddBook {...{ date: today, change }} />
    </Fold>
  );
}
