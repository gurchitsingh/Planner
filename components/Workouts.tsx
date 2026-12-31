'use client';
import { useState } from 'react';
import { weekday } from '../lib/dates.ts';
import { GYM_TINTS, tint } from '../lib/colour.ts';
import { SPLITS, movesFor, splitFor, splitOn, type Split } from '../lib/gym.ts';
import type { Doc } from '../lib/plan.ts';
import { useWide } from './device.ts';
import { Fold, FormTop, type ViewProps } from './ui.tsx';

const DAYS: [number, string][] = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];

export const Moves = ({ doc, split }: { doc: Doc; split: Split }) => (
  <ol className="moves">{movesFor(doc, split).split('\n').filter((x) => x.trim()).map((line, i) => {
    const [name, ...rest] = line.split(':');
    return <li key={i}><b>{name}</b>{rest.length > 0 && <span>{rest.join(':').trim()}</span>}</li>;
  })}</ol>
);

function Day({ doc, change, split, open }: { split: Exclude<Split, 'rest'>; open: boolean } & Pick<ViewProps, 'doc' | 'change'>) {
  const [draft, setDraft] = useState<string | null>(null);
  const s = SPLITS[split];
  const days = DAYS.filter(([d]) => splitOn(doc, d) === split).map(([, n]) => n).join(', ');
  return (
    <Fold colour={GYM_TINTS[split]} title={`${s.name} day`} meta={days || 'No day set'} open={open}>
      <p>{s.works}</p>
      {draft === null ? <><Moves doc={doc} split={split} /><button className="second" onClick={() => setDraft(movesFor(doc, split))}>Change exercises</button></> : <>
        <FormTop title="Change exercises" onBack={() => setDraft(null)} />
        <textarea className="tall" aria-label={`${s.name} day exercises, one on each line`} value={draft} maxLength={3000} onChange={(e) => setDraft(e.target.value)} />
        <button className="main" onClick={() => { change([{ p: ['gym', 'moves', split], v: draft.trim() || null }]); setDraft(null); }}>Save exercises</button></>}
    </Fold>
  );
}

export default function Workouts({ doc, today, change }: ViewProps) {
  const [editing, setEditing] = useState(false);
  const now = splitFor(doc, today);
  return (
    <section className="glass lift centered" style={tint(GYM_TINTS[now])}>
      <h2>{now === 'rest' ? 'Rest day today' : `${SPLITS[now].name} day today`}</h2>
      {now !== 'rest' && <p>{SPLITS[now].works}</p>}
      {!editing ? <ul className="split">{DAYS.map(([d, n]) => <li key={d} style={tint(GYM_TINTS[splitOn(doc, d)])} data-rest={splitOn(doc, d) === 'rest'} aria-current={d === weekday(today) ? 'date' : undefined}><small>{n}</small><b>{SPLITS[splitOn(doc, d)].name}</b></li>)}</ul>
        : DAYS.map(([d, n]) => <label key={d} className="line">{n}<select value={splitOn(doc, d)} onChange={(e) => change([{ p: ['gym', 'weeks', today], v: { ...Object.fromEntries(DAYS.map(([x]) => ['d' + x, splitOn(doc, x)])), ['d' + d]: e.target.value } }])}>{Object.entries(SPLITS).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}</select></label>)}
      <button className="second" onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Change days'}</button>
    </section>
  );
}
/** The exercises for each kind of day. On an iPad all three are open side by side. */
export function Days({ doc, today, change }: ViewProps) {
  const now = splitFor(doc, today), wide = useWide();
  return <div className="trio">{(['push', 'pull', 'legs'] as const).map((s) => <Day key={s + wide} {...{ doc, change, split: s, open: wide || s === now }} />)}</div>;
}
