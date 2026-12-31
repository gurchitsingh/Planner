'use client';
import { useState } from 'react';
import { TINTS } from '../lib/colour.ts';
import { STAGES } from '../lib/plan.ts';
import { Fold, FormTop, Remove, newId, type ViewProps } from './ui.tsx';

const AREAS = ['Ethical and Professional Standards', 'Quantitative Methods', 'Economics', 'Financial Statement Analysis', 'Corporate Finance',
  'Equities', 'Fixed Income', 'Derivatives', 'Alternative Investments', 'Portfolio Construction'];

export default function Topics({ doc, change }: ViewProps) {
  const list = Object.entries(doc.topics ?? {}).sort((a, b) => a[1].order - b[1].order);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(false);
  const add = (names: string[]) => {
    const have = new Set(list.map(([, t]) => t.name.toLowerCase()));
    const from = list.length ? list[list.length - 1][1].order + 1 : 0;
    const fresh = names.map((n) => n.trim().slice(0, 160)).filter((n) => { const k = n.toLowerCase(); return n && !have.has(k) && have.add(k); });
    if (fresh.length) change(fresh.map((name, i) => ({ p: ['topics', newId()], v: { name, order: from + i, stage: 0 } })));
    setText(''); setAdding(false);
  };
  const share = list.length ? list.reduce((n, [, t]) => n + t.stage, 0) / (list.length * (STAGES.length - 1)) : 0;
  const open = adding || !list.length;

  return (
    <Fold colour={TINTS.free} open title="CFA topics" meta={list.length ? `${Math.round(share * 100)}% covered` : 'No list yet'}>
      {open ? <>
        {list.length > 0 && <FormTop title="Add topics" onBack={() => setAdding(false)} />}
        <textarea aria-label="Topics, one on each line" placeholder="One topic on each line" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="main" disabled={!text.trim()} onClick={() => add(text.split('\n'))}>Add topics</button>
        {!list.length && <button className="second" onClick={() => add(AREAS)}>Start with the 10 official areas</button>}
      </> : <>
        <ul className="rows">{list.map(([id, t]) => (
          <li key={id} className="goal topic"><h3>{t.name}</h3>
            {editing ? <Remove what={t.name} onClick={() => change([{ p: ['topics', id], v: null }])} />
              : <select aria-label={`${t.name}, stage`} value={t.stage} onChange={(e) => change([{ p: ['topics', id, 'stage'], v: Number(e.target.value) }])}>{STAGES.map((s, i) => <option key={s} value={i}>{s}</option>)}</select>}
          </li>))}</ul>
        <div className="two"><button className="second" onClick={() => setAdding(true)}>Add topics</button><button className="second" onClick={() => setEditing(!editing)}>{editing ? 'Finish' : 'Edit list'}</button></div>
      </>}
    </Fold>
  );
}
