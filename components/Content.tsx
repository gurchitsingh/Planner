'use client';
import { useState, type FormEvent } from 'react';
import { fmt, mondayOf, weekday } from '../lib/dates.ts';
import { PLACES, piecesIn, type Published } from '../lib/content.ts';
import { settingsFor } from '../lib/plan.ts';
import { FormTop, Remove, newId, type ViewProps } from './ui.tsx';

const safe = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : undefined);
export const Pieces = ({ list, onRemove }: { list: Published[]; onRemove?: (id: string) => void }) => (
  <ul className="pieces">{list.map((c) => (
    <li key={c.id}><div><h3>{safe(c.link) ? <a href={safe(c.link)} target="_blank" rel="noreferrer">{c.title}</a> : c.title}</h3>
      <p>{c.kind === 'video' ? 'Video' : 'Written'} on {c.where === 'Other' ? 'another site' : c.where}, {fmt(c.date, { weekday: 'long' })}</p></div>
      {onRemove && <Remove what={c.title} onClick={() => onRemove(c.id)} />}</li>))}</ul>
);

/** The week's publishing goal: one piece at least, two or three in a good week. */
export default function Content({ doc, today, change }: ViewProps) {
  const [adding, setAdding] = useState(false);
  const s = settingsFor(doc, today);
  const list = piecesIn(doc, mondayOf(today)), n = list.length;
  const day = weekday(today), weekend = day === 0 || day === 6;
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? '').trim();
    if (!get('title')) return;
    change([{ p: ['content', newId()], v: { title: get('title'), kind: get('kind'), where: get('where'), date: get('date') || today, ...(get('link') && { link: get('link') }) } }]);
    setAdding(false);
  };
  return (
    <section className="glass content">
      <div className="head"><h2>Content this week</h2><div className="slots" role="img" aria-label={`${n} published, 1 is the minimum`}>{[0, 1, 2].map((i) => <i key={i} data-on={n > i} data-first={i === 0} />)}</div></div>
      {adding ? (
        <form className="stack" onSubmit={save}>
          <FormTop title="Add content" onBack={() => setAdding(false)} />
          <label>What did you publish?<input name="title" maxLength={140} required autoComplete="off" /></label>
          <div className="two"><label>Type<select name="kind"><option value="written">Written</option><option value="video">Video</option></select></label>
            <label>Where<select name="where">{PLACES.map((p) => <option key={p}>{p}</option>)}</select></label></div>
          <label>Published on<input name="date" type="date" min={mondayOf(today)} max={today} defaultValue={today} required /></label>
          <label>Link, if you want it here<input name="link" type="url" maxLength={500} autoComplete="off" /></label>
          <button className="main">Save</button>
        </form>
      ) : <>
        {n < 3 && <p>{n === 0 ? `${weekend ? 'Still to do. ' : ''}+${s.contentPoints} points` : `One more: +${s.contentMorePoints} points`}</p>}
        {n > 0 && <Pieces list={list} onRemove={(id) => change([{ p: ['content', id], v: null }])} />}
        <button className="second" onClick={() => setAdding(true)}>Add what I published</button>
      </>}
    </section>
  );
}
